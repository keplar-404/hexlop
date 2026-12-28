// Whop as the payment provider: the only file that knows Whop. Docs: docs.whop.com (webhooks, checkout
// configurations, memberships). Env: WHOP_API_KEY, WHOP_ACCOUNT_ID (biz_), WHOP_WEBHOOK_SECRET (ws_),
// WHOP_STARTER_VARIANT, WHOP_STANDARD_VARIANT and WHOP_PREMIUM_VARIANT (plan_, monthly, no initial price, unlimited stock),
// WHOP_SANDBOX=1 for sandbox.whop.com.
import type { BillingEvent, Item } from "@repo/shared/billing";

import { client, membership, money, planOf } from "./whop-client";

// One Whop webhook event as provider-neutral BillingEvents (none when it isn't one of ours).
export async function whopEvents(
	type: string,
	d: Record<string, unknown>,
): Promise<BillingEvent[]> {
	const out: BillingEvent[] = [];
	switch (type) {
		case "payment.succeeded": {
			const meta = (d.metadata ?? {}) as {
				userId?: unknown;
				item?: unknown;
				upgrade?: unknown;
			};
			const plan = planOf(d.variant_id);
			const item: Item | undefined =
				plan && plan !== "basic"
					? plan
					: meta.item === "pack"
						? "pack"
						: undefined;
			// Ours, but its plan's variant isn't set: fail, so Whop retries instead of the payment being lost.
			if (!item && meta.item)
				throw new Error(`no plan for variant ${d.variant_id} (${meta.item})`);
			if (!item) break; // not one of ours
			const why = String(d.billing_reason);
			const sub = d.membership_id ? String(d.membership_id) : undefined;
			// The plan's period comes from Whop, so our refill lines up with its renewals.
			const snap = sub && item !== "pack" ? await membership(sub) : undefined;
			if (snap) out.push(snap);
			out.push({
				type: "paid",
				paymentId: String(d.id),
				userId: typeof meta.userId === "string" ? meta.userId : undefined,
				subscriptionId: item === "pack" ? undefined : sub,
				item,
				reason:
					item === "pack"
						? "pack"
						: why === "subscription_cycle"
							? "renewal"
							: meta.upgrade === true
								? "upgrade"
								: "new",
				cents: Math.round(money(d.usd_total ?? d.total) * 100),
				periodEnd: snap?.periodEnd ?? undefined,
				// Only codes made in our Whop account exist, each limited to its plan.
				promo: d.promo_code_id ? String(d.promo_code_id) : undefined,
			});
			break;
		}
		case "refund.created":
		case "refund.updated": {
			if (d.status !== "succeeded") break;
			// `payment_id` on current API versions, `payment: { id }` on older webhook pins.
			const paymentId = String(
				d.payment_id ?? (d.payment as { id?: unknown } | undefined)?.id ?? "",
			);
			if (!paymentId.startsWith("pay_"))
				throw new Error(`refund ${d.id} has no payment id: ${Object.keys(d)}`);
			// Measure the refund against the payment in the buyer's own currency.
			const pay = (await client().payments.retrieve({
				id: paymentId,
			})) as unknown as Record<string, unknown>;
			const total = money(pay.total);
			if (!(total > 0)) break;
			out.push({
				type: "refunded",
				refundId: String(d.id),
				paymentId,
				share: money(d.amount) / total,
			});
			break;
		}
		case "dispute.created":
		case "dispute.updated": {
			const paymentId = String((d.payment as { id?: unknown })?.id);
			const disputeId = String(d.id);
			const s = String(d.status);
			out.push(
				s === "won"
					? { type: "dispute_won", disputeId, paymentId }
					: s === "lost" || s === "prevented"
						? { type: "dispute_lost", disputeId, paymentId }
						: { type: "disputed", disputeId, paymentId },
			);
			break;
		}
		case "membership.activated":
		case "membership.updated":
		case "membership.deactivated":
		case "membership.cancel_at_period_end_changed":
			// Whop sends messages late and out of order, so ask what is true now:
			// an old "active" would bring back an ended plan and cancel the new one.
			out.push(await membership(String(d.id)));
			break;
	}
	return out;
}

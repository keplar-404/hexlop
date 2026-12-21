// Whop as the payment provider: the only file that knows Whop. Docs: docs.whop.com (webhooks, checkout
// configurations, memberships). Env: WHOP_API_KEY, WHOP_ACCOUNT_ID (biz_), WHOP_WEBHOOK_SECRET (ws_),
// WHOP_STANDARD_VARIANT and WHOP_PREMIUM_VARIANT (plan_, monthly, no initial price, unlimited stock),
// WHOP_SANDBOX=1 for sandbox.whop.com. The API key needs payment:charge for upgrades.
import type { BillingEvent, Item } from "@repo/shared/billing";
import { PACK, type Plan } from "@repo/shared/credits";
import { WhopClient, WhopEnvironment } from "@whop/sdk";
import { unwrapWebhook } from "@whop/sdk/helpers";
import {
	type PaymentProvider,
	type SubscriptionSnapshot,
	UpgradeUnavailable,
} from "../provider";

const env = () =>
	process.env.WHOP_SANDBOX === "1"
		? WhopEnvironment.Sandbox
		: WhopEnvironment.Production;
const client = () =>
	new WhopClient({ token: process.env.WHOP_API_KEY, environment: env() });

const VARIANTS = () => ({
	standard: process.env.WHOP_STANDARD_VARIANT,
	premium: process.env.WHOP_PREMIUM_VARIANT,
});
const planOf = (variantId: unknown): Plan | undefined =>
	(Object.entries(VARIANTS()) as [Plan, string | undefined][]).find(
		([, v]) => v && v === variantId,
	)?.[0];

// Money is `{ amount: "10.00" }` on current API versions, a number on older webhook pins.
const money = (m: unknown) =>
	Number(
		typeof m === "object" && m !== null
			? (m as { amount?: unknown }).amount
			: m,
	);

// A raw API call for what the SDK doesn't wrap (change_variant).
async function call(path: string, body: unknown) {
	const res = await fetch(`${env().api}${path}`, {
		method: "POST",
		headers: {
			authorization: `Bearer ${process.env.WHOP_API_KEY}`,
			"content-type": "application/json",
		},
		body: JSON.stringify(body),
	});
	if (!res.ok)
		throw new Error(
			`whop ${path}: ${res.status} ${(await res.text()).slice(0, 300)}`,
		);
	return res.json() as Promise<Record<string, unknown>>;
}

type Membership = Record<string, unknown>;
const snapshot = (m: Membership): SubscriptionSnapshot => {
	const meta = (m.metadata ?? {}) as { userId?: unknown };
	return {
		type: "subscription",
		subscriptionId: String(m.id),
		userId: typeof meta.userId === "string" ? meta.userId : undefined,
		plan: planOf(m.variant_id),
		// past_due is Whop's grace period after a failed payment: still theirs until it ends.
		active: ["active", "trialing", "past_due"].includes(String(m.status)),
		cancelAtPeriodEnd: m.cancel_at_period_end === true,
		scheduledPlan: m.scheduled_variant_id
			? (planOf(m.scheduled_variant_id) ?? null)
			: null,
		periodEnd: m.current_period_end
			? new Date(String(m.current_period_end))
			: null,
	};
};
const membership = async (id: string) =>
	snapshot(
		(await client().memberships.retrieve({ id })) as unknown as Membership,
	);
const update = async (id: string, body: Record<string, unknown>) =>
	snapshot(
		(await client().memberships.update({
			id,
			...body,
		} as never)) as unknown as Membership,
	);

export const whop: PaymentProvider = {
	name: "whop",
	ready: () =>
		!!(
			process.env.WHOP_API_KEY &&
			process.env.WHOP_ACCOUNT_ID &&
			process.env.WHOP_WEBHOOK_SECRET &&
			process.env.WHOP_STANDARD_VARIANT &&
			process.env.WHOP_PREMIUM_VARIANT
		),

	live: () => process.env.WHOP_SANDBOX !== "1",

	async checkout(userId, item, returnUrl) {
		const res = await client().checkoutConfigurations.create({
			account_id: process.env.WHOP_ACCOUNT_ID,
			...(item === "pack"
				? {
						variant: {
							billing_type: "one_time",
							initial_price: PACK.price,
							currency: "usd",
							title: `${PACK.credits.toLocaleString("en-US")} credits`,
						},
					}
				: { variant_id: VARIANTS()[item] }),
			// Copied to the payment and the membership: the webhook reads whose it is.
			metadata: { userId, item },
			...(returnUrl ? { redirect_url: returnUrl } : {}),
		} as never);
		const url = (res as { purchase_url?: string | null }).purchase_url;
		if (!url) throw new Error("whop: checkout has no purchase_url");
		return url;
	},

	async upgradeNow(id, plan) {
		// Whop takes a scheduled plan only in its own update, and charge_now refuses while one is set.
		await update(id, { scheduled_variant_id: null });
		await update(id, { cancel_at_period_end: false });
		try {
			await call(`/memberships/${id}/change_variant`, {
				variant_id: VARIANTS()[plan as keyof ReturnType<typeof VARIANTS>],
				proration_behavior: "charge_now",
			});
		} catch (e) {
			// Whop accounts without prorated charging (2026-12: "variant_change_disabled").
			// Never fall back to proration "none": that would hand out the plan for free.
			if (String(e).includes("variant_change_disabled"))
				throw new UpgradeUnavailable();
			throw e;
		}
		return membership(id);
	},
	scheduleChange: (id, plan) =>
		update(id, {
			scheduled_variant_id: plan
				? VARIANTS()[plan as keyof ReturnType<typeof VARIANTS>]
				: null,
		}),
	cancelAtPeriodEnd: (id, on) => update(id, { cancel_at_period_end: on }),
	async cancelNow(id) {
		await client().memberships.cancel({ id });
	},

	async parseWebhook(body, headers) {
		const event = unwrapWebhook<{
			type: string;
			data: Record<string, unknown>;
		}>(body, { headers, key: process.env.WHOP_WEBHOOK_SECRET });
		const d = event.data;
		const out: BillingEvent[] = [];
		try {
			await read();
		} catch (e) {
			throw new Error(
				`${event.type} ${String(d?.id)}: ${(e as Error).message}`,
			);
		}
		return out;
		async function read() {
			switch (event.type) {
				case "payment.succeeded": {
					const meta = (d.metadata ?? {}) as {
						userId?: unknown;
						item?: unknown;
					};
					const plan = planOf(d.variant_id);
					const item: Item | undefined =
						plan === "standard" || plan === "premium"
							? plan
							: meta.item === "pack"
								? "pack"
								: undefined;
					if (!item) break; // not one of ours
					const why = String(d.billing_reason);
					const sub = d.membership_id ? String(d.membership_id) : undefined;
					// The plan's period comes from Whop, so our refill lines up with its renewals.
					const snap =
						sub && item !== "pack" ? await membership(sub) : undefined;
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
									: why === "variant_change" || why === "subscription_update"
										? "upgrade"
										: "new",
						cents: Math.round(money(d.usd_total ?? d.total) * 100),
						periodEnd: snap?.periodEnd ?? undefined,
					});
					break;
				}
				case "refund.created":
				case "refund.updated": {
					if (d.status !== "succeeded") break;
					// `payment_id` on current API versions, `payment: { id }` on older webhook pins.
					const paymentId = String(
						d.payment_id ??
							(d.payment as { id?: unknown } | undefined)?.id ??
							"",
					);
					if (!paymentId.startsWith("pay_"))
						throw new Error(
							`refund ${d.id} has no payment id: ${Object.keys(d)}`,
						);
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
					out.push(snapshot(d));
					break;
			}
		}
	},
};

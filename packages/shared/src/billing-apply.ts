import { sql } from "drizzle-orm";
import { at, type BillingEvent, type FollowUp, toBasic } from "./billing";
import { applyRefund } from "./billing-refund";
import { credits, PACK, PLANS, type Plan } from "./credits";
import { type Db, rowsOf } from "./db";

export async function applyEvent(
	db: Db,
	provider: string,
	e: BillingEvent,
): Promise<FollowUp> {
	if (e.type === "subscription") return applySubscription(db, provider, e);
	if (e.type === "paid") return applyPaid(db, provider, e);
	return applyRefund(db, provider, e);
}

async function applySubscription(
	db: Db,
	provider: string,
	e: Extract<BillingEvent, { type: "subscription" }>,
): Promise<FollowUp> {
	const subId = `${provider}:${e.subscriptionId}`;
	const [known] = rowsOf<{ user_id: string; plan: Plan }>(
		await db.execute(
			sql`select user_id, plan from billing_subscription where id = ${subId}`,
		),
	);
	const userId = e.userId ?? known?.user_id;
	const plan = e.plan ?? known?.plan;
	if (!userId || !plan) return {};
	await db.execute(sql`
			insert into billing_subscription (id, user_id, plan, active, cancel_at_period_end, scheduled_plan, period_end, updated_at)
			values (${subId}, ${userId}, ${plan}, ${e.active}, ${e.cancelAtPeriodEnd}, ${e.scheduledPlan ?? null}, ${e.periodEnd ? at(e.periodEnd) : null}, now())
			on conflict (id) do update set plan = excluded.plan, active = excluded.active,
				cancel_at_period_end = excluded.cancel_at_period_end, scheduled_plan = excluded.scheduled_plan,
				period_end = coalesce(excluded.period_end, billing_subscription.period_end), updated_at = now()`);
	// Ended: Basic from now, unless another subscription is active (an upgrade replaced this one: the
	// provider can report this end before the upgrade's payment, whose carry-over needs these credits).
	if (!e.active)
		await db.execute(sql`
				update user_credit set ${toBasic} where user_id = ${userId} and plan = ${plan}
				and not exists (select 1 from billing_subscription
					where user_id = ${userId} and active and id <> ${subId})`);
	// Two checkouts paid at once (two tabs): keep the newest, end the other so it never bills again.
	// Its payment stays recorded for a manual refund.
	if (e.active) {
		const [other] = rowsOf<{ id: string }>(
			await db.execute(sql`
					select id from billing_subscription
					where user_id = ${userId} and active and id <> ${subId} limit 1`),
		);
		if (other) {
			console.warn("billing: second subscription, ending", other.id);
			await db.execute(
				sql`update billing_subscription set active = false where id = ${other.id}`,
			);
			return { cancelSubscription: other.id };
		}
	}
	return {};
}

async function applyPaid(
	db: Db,
	provider: string,
	e: Extract<BillingEvent, { type: "paid" }>,
): Promise<FollowUp> {
	const id = (x: string) => `${provider}:${x}`;
	let userId = e.userId;
	if (!userId && e.subscriptionId) {
		const [s] = rowsOf<{ user_id: string }>(
			await db.execute(
				sql`select user_id from billing_subscription where id = ${id(e.subscriptionId)}`,
			),
		);
		userId = s?.user_id;
	}
	// Not from our checkout (e.g. bought on the provider's own store page): nobody to credit.
	// Logged, not thrown: a throw would make the provider retry it for days.
	if (!userId) {
		console.warn("billing: payment with no known user", e.paymentId);
		return {};
	}
	await credits(db, userId); // makes the row on first use
	const item = e.item;
	// Paid less than the price without one of our promo codes (a tampered checkout): record it, grant
	// nothing. 5% slack for currency conversion when the buyer pays in their own currency.
	const price = (item === "pack" ? PACK.price : PLANS[item].price) * 100;
	if (!e.promo && e.cents < price * 0.95) {
		console.warn("billing: underpaid", e.paymentId, e.cents, "<", price);
		await db.execute(sql`
				insert into billing_payment (id, user_id, item, cents, credits, status)
				values (${id(e.paymentId)}, ${userId}, ${item}, ${e.cents}, 0, 'underpaid')
				on conflict (id) do nothing`);
		return {};
	}
	// A promo code (ALPHA: first month free) works once per user, even from a second provider account:
	// a repeat is recorded, grants nothing, and its subscription is cancelled.
	if (e.promo) {
		const used = rowsOf(
			await db.execute(sql`
				select 1 from billing_payment where user_id = ${userId} and promo = ${e.promo}
				and id <> ${id(e.paymentId)} and status <> 'promo_reused' limit 1`),
		);
		if (used.length) {
			console.warn("billing: promo reused", e.paymentId, e.promo);
			await db.execute(sql`
				insert into billing_payment (id, user_id, item, cents, credits, status, promo)
				values (${id(e.paymentId)}, ${userId}, ${item}, ${e.cents}, 0, 'promo_reused', ${e.promo})
				on conflict (id) do nothing`);
			return e.subscriptionId
				? { cancelSubscription: id(e.subscriptionId) }
				: {};
		}
	}
	let n: number;
	if (item === "pack") n = PACK.credits;
	else n = PLANS[item].credits;
	const set =
		item === "pack"
			? sql`extra = extra + ${n}`
			: // New period. An upgrade keeps the old plan's leftover credits on top (they expire with the
				// new period); otherwise the plan's full grant replaces what was left (no roll-over).
				sql`plan = ${item},
						monthly = ${n} + ${e.reason === "upgrade" ? sql`greatest(monthly, 0)` : sql`0`},
						granted = ${n} + ${e.reason === "upgrade" ? sql`greatest(monthly, 0)` : sql`0`},
						period_end = ${e.periodEnd ? at(e.periodEnd) : sql`now() + interval '1 month'`}`;
	await db.execute(sql`
			with p as (
				insert into billing_payment (id, user_id, item, cents, credits, promo)
				values (${id(e.paymentId)}, ${userId}, ${item}, ${e.cents}, ${n}, ${e.promo ?? null})
				on conflict (id) do nothing returning 1
			), l as (
				insert into credit_ledger (id, user_id, delta, reason, note)
				select ${id(e.paymentId)}, ${userId}, ${n}, ${item === "pack" ? "pack" : "plan"},
					${item === "pack" ? "Credit pack" : `${PLANS[item].name} plan${e.reason === "upgrade" ? " (upgrade)" : e.reason === "renewal" ? " (renewal)" : ""}`}
				where exists (select 1 from p)
				on conflict (id) do nothing returning 1
			)
			update user_credit set ${set}
			where user_id = ${userId} and exists (select 1 from l)`);
	return {};
}

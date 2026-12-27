import { sql } from "drizzle-orm";
import {
	at,
	type BillingEvent,
	type FollowUp,
	toBasic,
	UPGRADE,
} from "./billing";
import { promoOnce } from "./billing-promo";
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
			on conflict (id) do update set plan = excluded.plan,
				active = excluded.active and not billing_subscription.ending,
				ending = billing_subscription.ending and excluded.active,
				cancel_at_period_end = excluded.cancel_at_period_end, scheduled_plan = excluded.scheduled_plan,
				period_end = coalesce(excluded.period_end, billing_subscription.period_end), updated_at = now()`);
	// Ended: Basic from now, unless another subscription is active (an upgrade replaced this one: the
	// provider can report this end before the upgrade's payment, whose carry-over needs these credits).
	if (!e.active)
		await db.execute(sql`
				update user_credit set ${toBasic} where user_id = ${userId} and plan = ${plan}
				and not exists (select 1 from billing_subscription
					where user_id = ${userId} and active and id <> ${subId})`);
	// An upgrade, or two checkouts paid at once (two tabs): keep the newest, end the other so it never
	// bills again. Its payment stays recorded for a manual refund.
	if (e.active)
		await db.execute(sql`
				update billing_subscription set active = false, ending = true
				where user_id = ${userId} and active and id <> ${subId}
				and exists (select 1 from billing_subscription where id = ${subId} and active)`);
	const [old] = rowsOf<{ id: string }>(
		await db.execute(
			sql`select id from billing_subscription where user_id = ${userId} and ending limit 1`,
		),
	);
	if (!old) return {};
	console.warn("billing: replaced subscription, ending", old.id);
	return { cancelSubscription: old.id };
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
	const record = (status: "underpaid" | "replaced") =>
		db.execute(sql`
				insert into billing_payment (id, user_id, item, cents, credits, status)
				values (${id(e.paymentId)}, ${userId}, ${item}, ${e.cents}, 0, ${status})
				on conflict (id) do nothing`);
	// The old plan of an upgrade renewed before the provider ended it: it must not take the new plan's place.
	const replaced = rowsOf(
		await db.execute(sql`
				select 1 from billing_subscription s
				where s.id = ${id(e.subscriptionId ?? "")} and not s.active and exists (
					select 1 from billing_subscription where user_id = ${userId} and active)`),
	);
	if (replaced.length) {
		console.warn("billing: paid for a replaced plan, refund it", e.paymentId);
		await record("replaced");
		return {};
	}
	// Paid less than the price without one of our promo codes (a tampered checkout): record it, grant
	// nothing. 5% slack for currency conversion when the buyer pays in their own currency.
	const price = (item === "pack" ? PACK.price : PLANS[item].price) * 100;
	if (!e.promo && e.cents < price * 0.95) {
		console.warn("billing: underpaid", e.paymentId, e.cents, "<", price);
		await record("underpaid");
		return {};
	}
	// A promo code works once per user (billing-promo.ts).
	const promo = promoOnce(db, e, id, userId);
	if (await promo.usedBefore()) return promo.reused();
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
				values (${id(e.paymentId)}, ${userId}, ${item}, ${e.cents}, ${n}, ${promo.claim})
				-- Any conflict: the same payment again, or (billing_payment_promo_once) a parallel
				-- payment that claimed the code first.
				on conflict do nothing returning 1
			), l as (
				insert into credit_ledger (id, user_id, delta, reason, note)
				select ${id(e.paymentId)}, ${userId}, ${n}, ${item === "pack" ? "pack" : "plan"},
					${item === "pack" ? "Credit pack" : `${PLANS[item].name} plan${e.reason === "upgrade" ? UPGRADE : e.reason === "renewal" ? " (renewal)" : ""}`}
				where exists (select 1 from p)
				on conflict (id) do nothing returning 1
			)
			update user_credit set ${set}
			where user_id = ${userId} and exists (select 1 from l)`);
	return (await promo.lostRace()) ? promo.reused() : {};
}

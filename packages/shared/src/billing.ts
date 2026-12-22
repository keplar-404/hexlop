// Billing module: what payments do to credits. Provider-neutral: a payment provider
// (apps/backend/src/billing/providers/) turns its webhooks into BillingEvents; only this file changes credits.
// Every change is one idempotent SQL statement keyed by the provider's own id.
import { sql } from "drizzle-orm";
import {
	boolean,
	index,
	integer,
	pgTable,
	text,
	timestamp,
} from "drizzle-orm/pg-core";
import { credits, PACK, PLANS, type Plan } from "./credits";
import type { Db } from "./db";

export type Item = Exclude<Plan, "basic"> | "pack";
export const PAID: Exclude<Plan, "basic">[] = ["standard", "premium"];

// One row per provider payment: what it granted and how much came back.
export const billingPayment = pgTable(
	"billing_payment",
	{
		id: text("id").primaryKey(), // `${provider}:${payment id}`
		userId: text("user_id").notNull(),
		item: text("item").$type<Item>().notNull(),
		cents: integer("cents").notNull(),
		credits: integer("credits").notNull(),
		refundedCents: integer("refunded_cents").notNull().default(0),
		// paid | disputed | dispute_lost: a disputed buyer can't check out again.
		status: text("status").notNull().default("paid"),
		createdAt: timestamp("created_at").defaultNow().notNull(),
	},
	(t) => [index("billing_payment_user_idx").on(t.userId, t.createdAt)],
);

// The user's subscription as the provider last reported it.
export const billingSubscription = pgTable(
	"billing_subscription",
	{
		id: text("id").primaryKey(), // `${provider}:${subscription id}`
		userId: text("user_id").notNull(),
		plan: text("plan").$type<Plan>().notNull(),
		active: boolean("active").notNull(),
		cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
		scheduledPlan: text("scheduled_plan").$type<Plan>(),
		periodEnd: timestamp("period_end"),
		updatedAt: timestamp("updated_at").defaultNow().notNull(),
	},
	(t) => [index("billing_subscription_user_idx").on(t.userId)],
);

export type BillingEvent =
	| {
			type: "paid";
			paymentId: string;
			userId?: string;
			subscriptionId?: string;
			item: Item;
			// new = first payment, renewal, upgrade = a higher plan bought at full price, pack = one-time.
			reason: "new" | "renewal" | "upgrade" | "pack";
			cents: number;
			periodEnd?: Date;
			// A promo code we created in the provider (e.g. ALPHA, first month free): paid less on purpose.
			promo?: string;
	  }
	// `share`: the refunded part of the payment, 0..1, measured in the currency the buyer paid in.
	| { type: "refunded"; refundId: string; paymentId: string; share: number }
	| { type: "disputed"; disputeId: string; paymentId: string }
	| { type: "dispute_won"; disputeId: string; paymentId: string }
	| { type: "dispute_lost"; disputeId: string; paymentId: string }
	| {
			type: "subscription";
			subscriptionId: string;
			userId?: string;
			plan?: Plan;
			active: boolean;
			cancelAtPeriodEnd: boolean;
			scheduledPlan?: Plan | null;
			periodEnd?: Date | null;
	  };

// Timestamp columns hold UTC without a zone: send an ISO string, never a Date (drivers write Dates in the
// server's local time).
const at = (d: Date) =>
	sql`(${d.toISOString()}::timestamptz at time zone 'utc')`;

// A plan ended now (cancelled at period end, refunded, charged back): Basic from now, with Basic's
// credits and a new period. The old plan's credits don't stay (they were only valid for its period).
const toBasic = sql`plan = 'basic', monthly = ${PLANS.basic.credits}, granted = ${PLANS.basic.credits},
	period_end = now() + interval '1 month'`;

const rowsOf = <T>(r: unknown) =>
	((r as { rows?: T[] }).rows ?? (r as T[])) as T[];

// Takes `n` credits back from the bucket the payment filled. A pack's come out of bought credits (may go
// negative, which blocks all spending until paid), so a chargeback can't keep them by draining plan credits
// that expire anyway. A plan's come out of plan credits (never below 0), the rest from bought ones.
const takeBack = (n: unknown, item: Item) =>
	item === "pack"
		? sql`extra = extra - ${n}`
		: sql`
	monthly = greatest(monthly - ${n}, 0),
	extra = extra - greatest(${n} - monthly, 0)`;

// What to do with the provider afterwards (the provider layer runs it).
export type FollowUp = { cancelSubscription?: string };

export async function applyEvent(
	db: Db,
	provider: string,
	e: BillingEvent,
): Promise<FollowUp> {
	const id = (x: string) => `${provider}:${x}`;
	if (e.type === "subscription") {
		const subId = id(e.subscriptionId);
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

	if (e.type === "paid") {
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
				insert into billing_payment (id, user_id, item, cents, credits)
				values (${id(e.paymentId)}, ${userId}, ${item}, ${e.cents}, ${n})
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

	// Refunds and disputes: take back the paid-for credits in proportion to the money returned.
	const pay = id(e.paymentId);
	const [p] = rowsOf<{
		user_id: string;
		item: Item;
		cents: number;
		credits: number;
		refunded_cents: number;
		status: string;
	}>(await db.execute(sql`select * from billing_payment where id = ${pay}`));
	if (!p) {
		console.warn("billing: refund or dispute for an unknown payment", pay);
		return {};
	}
	const cents = Number(p.cents);
	const granted = Number(p.credits);
	// Nothing was granted for it: its refund or dispute changes nothing here.
	if (p.status === "underpaid") return {};
	const sub = await latestSubscription(db, p.user_id);
	// Losing the money for a plan payment ends the plan now.
	const endPlan = async () => {
		if (p.item === "pack") return {};
		await db.execute(
			sql`update user_credit set ${toBasic} where user_id = ${p.user_id}`,
		);
		return sub?.active ? { cancelSubscription: sub.id } : {};
	};

	if (e.type === "refunded") {
		const back = Math.min(
			Math.round(Math.min(Math.max(e.share, 0), 1) * cents),
			cents - Number(p.refunded_cents),
		);
		const n = Math.round((granted * Math.max(back, 0)) / Math.max(cents, 1));
		const rows = rowsOf(
			await db.execute(sql`
			with l as (
				insert into credit_ledger (id, user_id, delta, reason, note)
				values (${id(`refund:${e.refundId}`)}, ${p.user_id}, ${-n}, 'refund', ${p.item === "pack" ? "Refund (credit pack)" : "Refund (plan)"})
				on conflict (id) do nothing returning 1
			), p as (
				update billing_payment set refunded_cents = refunded_cents + ${Math.max(back, 0)}
				where id = ${pay} and exists (select 1 from l) returning refunded_cents
			)
			update user_credit set ${takeBack(n, p.item)}
			where user_id = ${p.user_id} and exists (select 1 from l) returning 1`),
		);
		const full = Number(p.refunded_cents) + back >= cents;
		return rows.length && full ? endPlan() : {};
	}

	if (e.type === "disputed") {
		// The bank is taking the money back: treat it as a full refund at once.
		const n = Math.round(
			(granted * (cents - Number(p.refunded_cents))) / Math.max(cents, 1),
		);
		const rows = rowsOf(
			await db.execute(sql`
			with l as (
				insert into credit_ledger (id, user_id, delta, reason, note)
				values (${id(`dispute:${e.disputeId}`)}, ${p.user_id}, ${-n}, 'refund', ${p.item === "pack" ? "Chargeback (credit pack)" : "Chargeback (plan)"})
				on conflict (id) do nothing returning 1
			), s as (
				update billing_payment set status = 'disputed' where id = ${pay} and exists (select 1 from l)
			)
			update user_credit set ${takeBack(n, p.item)}
			where user_id = ${p.user_id} and exists (select 1 from l) returning 1`),
		);
		return rows.length ? endPlan() : {};
	}

	if (e.type === "dispute_won") {
		// We kept the money: the credits come back as bought credits (the plan stays ended).
		const n = Math.round(
			(granted * (cents - Number(p.refunded_cents))) / Math.max(cents, 1),
		);
		await db.execute(sql`
			with l as (
				insert into credit_ledger (id, user_id, delta, reason, note)
				select ${id(`dispute-won:${e.disputeId}`)}, ${p.user_id}, ${n}, 'refund', 'Chargeback won (credit pack)'
				where exists (select 1 from credit_ledger where id = ${id(`dispute:${e.disputeId}`)})
				on conflict (id) do nothing returning 1
			), s as (
				update billing_payment set status = 'paid' where id = ${pay} and exists (select 1 from l)
			)
			update user_credit set extra = extra + ${n}
			where user_id = ${p.user_id} and exists (select 1 from l)`);
		return {};
	}

	// dispute_lost: taken back (also when "lost" is the first we hear of it); the status blocks new checkouts.
	const follow = await applyEvent(db, provider, { ...e, type: "disputed" });
	await db.execute(
		sql`update billing_payment set status = 'dispute_lost' where id = ${pay}`,
	);
	return follow;
}

export async function latestSubscription(db: Db, userId: string) {
	const [s] = rowsOf<{
		id: string;
		plan: Plan;
		active: boolean;
		cancel_at_period_end: boolean;
		scheduled_plan: Plan | null;
		period_end: string | null;
	}>(
		await db.execute(sql`
			select * from billing_subscription where user_id = ${userId}
			order by active desc, updated_at desc limit 1`),
	);
	return s;
}

// Anti-fraud: anyone with an open or lost chargeback can't buy again.
export async function billingBlocked(db: Db, userId: string) {
	const rows = rowsOf(
		await db.execute(sql`
			select 1 from billing_payment
			where user_id = ${userId} and status in ('disputed', 'dispute_lost') limit 1`),
	);
	return rows.length > 0;
}

// For refund requests: each payment and the credits spent since it (spent > 0 → refuse, per the terms).
export async function paymentsWithUse(db: Db, userId: string) {
	return rowsOf(
		await db.execute(sql`
			select p.id, p.item, p.cents, p.credits, p.refunded_cents, p.status, p.created_at,
				coalesce((select -sum(delta) from credit_ledger l
					where l.user_id = p.user_id and l.delta < 0
					and l.reason in ('chat', 'computer', 'media') and l.created_at >= p.created_at), 0) as spent_since
			from billing_payment p where p.user_id = ${userId} order by p.created_at desc`),
	);
}

// Billing module: what payments do to credits. Provider-neutral: a payment provider
// (apps/backend/src/billing/providers/) turns its webhooks into BillingEvents; only billing-apply.ts and
// billing-refund.ts change credits. Every change is one idempotent SQL statement keyed by the provider's own id.
import { sql } from "drizzle-orm";
import {
	boolean,
	index,
	integer,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
} from "drizzle-orm/pg-core";
import { type PaidPlan, PLANS, type Plan } from "./credits";
import { type Db, rowsOf } from "./db";

export type Item = PaidPlan | "pack";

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
		// The provider's promo code id when one was used: each code once per user (billing-apply.ts).
		promo: text("promo"),
		// paid | disputed | dispute_lost | underpaid | promo_reused | replaced: a disputed buyer can't check out again.
		status: text("status").notNull().default("paid"),
		createdAt: timestamp("created_at").defaultNow().notNull(),
	},
	(t) => [
		index("billing_payment_user_idx").on(t.userId, t.createdAt),
		// One claim per code per user, so two payments at once can't both use it (billing-apply.ts).
		uniqueIndex("billing_payment_promo_once")
			.on(t.userId, t.promo)
			.where(sql`promo is not null and status <> 'promo_reused'`),
	],
);

// The user's subscription as the provider last reported it.
export const billingSubscription = pgTable(
	"billing_subscription",
	{
		id: text("id").primaryKey(), // `${provider}:${subscription id}`
		userId: text("user_id").notNull(),
		plan: text("plan").$type<Plan>().notNull(),
		active: boolean("active").notNull(),
		// A newer subscription replaced it and the provider still has to end it: cancelled again on every
		// event until the provider says it ended, and its payments grant nothing.
		ending: boolean("ending").notNull().default(false),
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
export const at = (d: Date) =>
	sql`(${d.toISOString()}::timestamptz at time zone 'utc')`;

// A plan ended now (cancelled at period end, refunded, charged back): no plan and no plan credits from now. The old plan's credits don't stay (they were only valid for its period).
export const toBasic = sql`plan = 'basic', monthly = ${PLANS.basic.credits}, granted = ${PLANS.basic.credits},
	period_end = now() + interval '1 month'`;

// In the ledger note of an upgrade: it kept the old plan's leftover credits, where any other plan payment
// replaced them. A refund reads it (billing-refund.ts).
export const UPGRADE = " (upgrade)";

// What to do with the provider afterwards (the provider layer runs it).
export type FollowUp = { cancelSubscription?: string };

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

// Credits spent since the payment `p` of the query around it.
export const spentSince = sql`coalesce((select -sum(delta) from credit_ledger l
	where l.user_id = p.user_id and l.delta < 0
	and l.reason in ('chat', 'computer', 'media') and l.created_at >= p.created_at), 0)`;

// For refund requests: each payment and the credits spent since it (spent > 0 → refuse, per the terms).
export async function paymentsWithUse(db: Db, userId: string) {
	return rowsOf(
		await db.execute(sql`
			select p.id, p.item, p.cents, p.credits, p.refunded_cents, p.status, p.created_at,
				${spentSince} as spent_since
			from billing_payment p where p.user_id = ${userId} order by p.created_at desc`),
	);
}

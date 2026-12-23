// Credits module: plans, balances, charges. 1 credit = $0.001 of real cost × MARKUP.
// Delete this file (and its calls) to run Hexlop without billing.
import { sql } from "drizzle-orm";
import { index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { canUse, PLAN_SIZE, type Size } from "./computer-sizes";
import { type Db, rowsOf } from "./db";
import { utc } from "./time";

export const PLANS = {
	// No plan: signed up, or a plan ended. Stored as "basic" (older rows); never sold or shown as a plan.
	basic: { name: "No plan", price: 0, credits: 0 },
	starter: { name: "Starter", price: 15, credits: 15_000 },
	standard: { name: "Standard", price: 25, credits: 31_250 },
	premium: { name: "Premium", price: 95, credits: 133_000 },
} as const;
export type Plan = keyof typeof PLANS;
export type PaidPlan = Exclude<Plan, "basic">;
// What is for sale, cheapest first.
export const PAID = [
	"starter",
	"standard",
	"premium",
] as const satisfies PaidPlan[];
// Fewer credits per dollar than any plan (they never expire), so a monthly plan is always the better deal.
export const PACK = { credits: 8_000, price: 10 };
// Our prices are before tax: the checkout works it out from the buyer's country and adds it (Whop: tax_type "exclusive").
export const TAX_NOTE =
	"Prices are before tax. Any tax (VAT, GST) is worked out and added at checkout.";
// Every rate is at least 2x cost: Premium sells a credit for ~$0.00069 after fees, and OpenRouter adds 5.5%.
export const VOICE_MARKUP = 2;

export const userCredit = pgTable("user_credit", {
	userId: text("user_id").primaryKey(),
	plan: text("plan").$type<Plan>().notNull().default("basic"),
	// This period's plan credits, spent first; never below 0.
	monthly: integer("monthly").notNull(),
	// The plan credits this period started with (the plan's grant, plus credits carried over on an
	// upgrade): the "of N total" the page shows. Null on old rows: the plan's grant.
	granted: integer("granted"),
	// Bought credits: never expire; may go below 0 when a turn overshoots.
	extra: integer("extra").notNull().default(0),
	periodEnd: timestamp("period_end").notNull(),
	// Computer runs are billed up to here (E2B events at or before it are paid).
	computerPaidUntil: timestamp("computer_paid_until"),
	// Sum of live credit_hold rows: reserved for running work, not spendable elsewhere.
	held: integer("held").notNull().default(0),
	// The computer size the user picked (Settings > Resource monitor); null: their plan's biggest.
	computerSize: text("computer_size").$type<Size>(),
});

// Every change, once: the id is the idempotency key.
export const creditLedger = pgTable(
	"credit_ledger",
	{
		id: text("id").primaryKey(),
		userId: text("user_id").notNull(),
		delta: integer("delta").notNull(),
		reason: text("reason").$type<"chat" | "computer" | "media">().notNull(),
		note: text("note"),
		createdAt: timestamp("created_at").defaultNow().notNull(),
	},
	(t) => [index("credit_ledger_user_idx").on(t.userId, t.createdAt)],
);

export class OutOfCredits extends Error {
	constructor() {
		super(
			"You're out of credits. Choose a plan or buy a credit pack in Settings > Plan & usage.",
		);
	}
}

// A period ended: no plan restarts at 0 by the clock (it only counts "this month"). Paid plans are renewed only by a payment (billing.ts);
// with none 2 days after the end (renewal failed or cancelled), the user has no plan.
export const ended = (t = sql`user_credit`) =>
	sql`${t}.period_end <= now() - case ${t}.plan when 'basic' then interval '0 s' else interval '2 days' end`;
export const BASIC = PLANS.basic.credits;

// The user's row: made on first use, refilled when the period ended. One round trip.
// ponytail: a long gap restarts the period from now; Whop's renewal will set periodEnd later.
type Row = {
	plan: Plan;
	monthly: number;
	granted: number | null;
	extra: number;
	period_end: string;
	computer_paid_until: string | null;
	held: number;
	computer_size: Size | null;
};
export async function credits(db: Db, userId: string) {
	const rows = await db.execute(sql`
		with up as (
			insert into user_credit (user_id, monthly, period_end)
			values (${userId}, ${PLANS.basic.credits}, now() + interval '1 month')
			on conflict (user_id) do update set
				plan = 'basic', monthly = ${BASIC}, granted = ${BASIC}, period_end = now() + interval '1 month'
			where ${ended()}
			returning plan, monthly, granted, extra, period_end, computer_paid_until, held, computer_size
		)
		select * from up
		union all
		select plan, monthly, granted, extra, period_end, computer_paid_until, held, computer_size from user_credit
		where user_id = ${userId} and not exists (select 1 from up)`);
	const [row] = rowsOf<Row>(rows);
	const size = row.computer_size;
	return {
		plan: row.plan,
		// What a new computer starts with; a pick above the plan (after a downgrade) doesn't count.
		computerSize: size && canUse(row.plan, size) ? size : PLAN_SIZE[row.plan],
		monthly: Number(row.monthly),
		granted: Number(row.granted ?? PLANS[row.plan].credits),
		extra: Number(row.extra),
		left: Number(row.monthly) + Number(row.extra),
		// What new work may still reserve: the balance less live holds.
		available: Number(row.monthly) + Number(row.extra) - Number(row.held),
		periodEnd: utc(row.period_end),
		computerPaidUntil: row.computer_paid_until
			? utc(row.computer_paid_until)
			: null,
	};
}

// Spends plan credits first, then bought ones. A repeated key changes nothing.
export async function charge(
	db: Db,
	userId: string,
	key: string,
	cost: number,
	reason: "chat" | "computer" | "media",
	note?: string,
) {
	if (!(cost > 0)) return;
	await db.execute(sql`
		with l as (
			insert into credit_ledger (id, user_id, delta, reason, note)
			values (${key}, ${userId}, ${-cost}, ${reason}, ${note ?? null})
			on conflict (id) do nothing
			returning 1
		)
		update user_credit set
			monthly = monthly - least(greatest(monthly, 0), ${cost}),
			extra = extra - (${cost} - least(greatest(monthly, 0), ${cost}))
		where user_id = ${userId} and exists (select 1 from l)`);
}

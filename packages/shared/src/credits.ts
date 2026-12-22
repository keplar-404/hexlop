// Credits module: plans, balances, charges. 1 credit = $0.001 of real cost × MARKUP.
// Delete this file (and its calls) to run K4 without billing.
import { sql } from "drizzle-orm";
import { index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { type Db, rowsOf } from "./db";
import { utc } from "./time";

export const PLANS = {
	basic: { name: "Basic", price: 0, credits: 1_000 },
	standard: { name: "Standard", price: 20, credits: 25_000 },
	premium: { name: "Premium", price: 50, credits: 70_000 },
} as const;
export type Plan = keyof typeof PLANS;
export const PACK = { credits: 10_000, price: 10 };
// Media costs more per call than chat; voice typing in the prompt bar costs less.
export const VOICE_MARKUP = 1;
// E2B k4-desktop (4 vCPU, 8 GB) costs $0.33/h; 10/min = $0.60/h.
export const COMPUTER_PER_MIN = 10;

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
});

// Credits reserved before work whose cost isn't known yet (a turn, a media call).
// `owner` groups a turn's chunks; a hold past `expiresAt` is freed by the next reserve.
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
			"You're out of credits. Upgrade your plan in Settings > Plan & usage, or wait for the monthly refill.",
		);
	}
}

// A period ended: Basic refills by the clock. Paid plans are renewed only by a payment (billing.ts);
// with none 2 days after the end (renewal failed or cancelled), the user is back on Basic.
export const ended = (t = sql`user_credit`) =>
	sql`${t}.period_end <= now() - case ${t}.plan when 'basic' then interval '0 s' else interval '2 days' end`;
export const BASIC = PLANS.basic.credits;

// The user's row: made on first use, refilled when the period ended. One round trip.
// ponytail: a long gap restarts the period from now; Whop's renewal will set periodEnd later.
// Columns are UTC without a zone: a bare string would parse as local time.
type Row = {
	plan: Plan;
	monthly: number;
	granted: number | null;
	extra: number;
	period_end: string;
	computer_paid_until: string | null;
	held: number;
};
export async function credits(db: Db, userId: string) {
	const rows = await db.execute(sql`
		with up as (
			insert into user_credit (user_id, monthly, period_end)
			values (${userId}, ${PLANS.basic.credits}, now() + interval '1 month')
			on conflict (user_id) do update set
				plan = 'basic', monthly = ${BASIC}, granted = ${BASIC}, period_end = now() + interval '1 month'
			where ${ended()}
			returning plan, monthly, granted, extra, period_end, computer_paid_until, held
		)
		select * from up
		union all
		select plan, monthly, granted, extra, period_end, computer_paid_until, held from user_credit
		where user_id = ${userId} and not exists (select 1 from up)`);
	const [row] = rowsOf<Row>(rows);
	return {
		plan: row.plan,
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

// Reserves up to `want` credits in one statement and returns how many it got (0 = out of credits).
// Atomic: the update locks the user's row, so parallel work can't reserve the same credits.
// Idempotent on `id`: a retried call returns the first result. Frees expired holds on the way.
// Uses PostgreSQL 18's RETURNING old/new.
// Ends `owner`'s holds and charges the real cost, in one statement. A repeated key changes nothing.
// cost 0 only frees the holds. Plan credits go first; bought ones may dip below 0 by the overshoot.
// Fractional credits for one model answer. The user's own keys and free models cost 0.
// Whole credits for a media call that cost `usd` (from mediaModels or OpenRouter's usage.cost).
// Computer time: billed by the second from E2B's own run lengths (billComputer in computer.ts). While it
// runs, each window of IDLE_MS (E2B keeps it on that long after each connect) holds that window's credits,
// so a user with none can't start or keep it running. Holds are freed once it's off.
// `_via` (what woke it) was the old charge's note; runs are now billed from E2B's events.

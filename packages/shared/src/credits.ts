// Credits module: plans, balances, charges. 1 credit = $0.001 of real cost × MARKUP.
// Delete this file (and its calls) to run K4 without billing.
import { sql } from "drizzle-orm";
import { index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import type { Db } from "./db";
import { findModel } from "./models";
import { parseRef } from "./providers";

export const PLANS = {
	basic: { name: "Basic", price: 0, credits: 1_000 },
	standard: { name: "Standard", price: 20, credits: 25_000 },
	premium: { name: "Premium", price: 50, credits: 70_000 },
} as const;
export type Plan = keyof typeof PLANS;
export const PACK = { credits: 10_000, price: 10 };
const MARKUP = 1.25;
// Media costs more per call than chat; voice typing in the prompt bar costs less.
const MEDIA_MARKUP = 1.5;
export const VOICE_MARKUP = 1;
// E2B k4-desktop (4 vCPU, 8 GB) costs $0.33/h; 10/min = $0.60/h.
export const COMPUTER_PER_MIN = 10;

export const userCredit = pgTable("user_credit", {
	userId: text("user_id").primaryKey(),
	plan: text("plan").$type<Plan>().notNull().default("basic"),
	// This period's plan credits, spent first; never below 0.
	monthly: integer("monthly").notNull(),
	// Bought credits: never expire; may go below 0 when a turn overshoots.
	extra: integer("extra").notNull().default(0),
	periodEnd: timestamp("period_end").notNull(),
	computerPaidUntil: timestamp("computer_paid_until"),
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
			"You're out of credits. Upgrade your plan in Settings > Plan & usage, or wait for the monthly refill.",
		);
	}
}

const grant = sql`case ${userCredit.plan} ${sql.join(
	Object.entries(PLANS).map(([k, p]) => sql`when ${k} then ${p.credits}`),
	sql` `,
)} else ${PLANS.basic.credits} end`;

// The user's row: made on first use, refilled when the period ended. One round trip.
// ponytail: a long gap restarts the period from now; Whop's renewal will set periodEnd later.
// Columns are UTC without a zone: a bare string would parse as local time.
export const utc = (s: string | Date) =>
	s instanceof Date
		? s
		: new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : `${s.replace(" ", "T")}Z`);
type Row = {
	plan: Plan;
	monthly: number;
	extra: number;
	period_end: string;
	computer_paid_until: string | null;
};
export async function credits(db: Db, userId: string) {
	const rows = await db.execute(sql`
		with up as (
			insert into user_credit (user_id, monthly, period_end)
			values (${userId}, ${PLANS.basic.credits}, now() + interval '1 month')
			on conflict (user_id) do update set
				monthly = (${grant})::int, period_end = now() + interval '1 month'
			where user_credit.period_end <= now()
			returning plan, monthly, extra, period_end, computer_paid_until
		)
		select * from up
		union all
		select plan, monthly, extra, period_end, computer_paid_until from user_credit
		where user_id = ${userId} and not exists (select 1 from up)`);
	// neon-serverless returns { rows }, neon-http the array.
	const [row] = ((rows as { rows?: Row[] }).rows ??
		(rows as unknown as Row[])) as Row[];
	return {
		plan: row.plan,
		monthly: Number(row.monthly),
		extra: Number(row.extra),
		left: Number(row.monthly) + Number(row.extra),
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

type Usage = {
	inputTokens?: number;
	outputTokens?: number;
	cacheReadTokens?: number;
};
// Fractional credits for one model answer. The user's own keys and free models cost 0.
export function tokenCredits(modelRef: unknown, u: Usage) {
	if (parseRef(modelRef)) return 0;
	const p = findModel(modelRef).price;
	const cached = u.cacheReadTokens ?? 0;
	const fresh = Math.max(0, (u.inputTokens ?? 0) - cached);
	const usd =
		(fresh * p[0] + (u.outputTokens ?? 0) * p[1] + cached * p[2]) / 1e6;
	return usd * 1000 * MARKUP;
}

// Whole credits for a media call that cost `usd` (from mediaModels or OpenRouter's usage.cost).
export const mediaCredits = (usd: number, markup = MEDIA_MARKUP) =>
	usd > 0 ? Math.ceil(usd * 1000 * markup) : 0;

// Computer time, paid ahead in windows: E2B keeps it on `idleMs` after each connect.
// Charges up to now + 2 windows, so the next connects in this window cost no DB call.
// ponytail: overcharges at most one idle window (~50 credits) per session; exact per-second billing would need E2B's lifecycle events.
const paidUntil = new Map<string, number>();
export async function prepayComputer(db: Db, userId: string, idleMs: number) {
	const now = Date.now();
	if ((paidUntil.get(userId) ?? 0) >= now + idleMs) return;
	const c = await credits(db, userId);
	if (c.left <= 0) throw new OutOfCredits();
	const from = Math.max(c.computerPaidUntil?.getTime() ?? 0, now);
	const until = now + 2 * idleMs;
	if (from < now + idleMs) {
		// Same `from` on two instances = same key: charged once.
		await charge(
			db,
			userId,
			`computer:${userId}:${from}`,
			Math.ceil((until - from) / 60_000) * COMPUTER_PER_MIN,
			"computer",
		);
		await db.execute(sql`
			update user_credit set computer_paid_until = greatest(coalesce(computer_paid_until, to_timestamp(0)::timestamp), to_timestamp(${until / 1000}::double precision)::timestamp)
			where user_id = ${userId}`);
	}
	if (paidUntil.size > 10_000) paidUntil.clear();
	paidUntil.set(userId, Math.max(from, until));
}

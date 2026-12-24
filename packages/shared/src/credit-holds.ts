import { sql } from "drizzle-orm";
import { index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { SIZES } from "./computer-sizes";
import { computerRow } from "./computer-state";
import { BASIC, credits, ended, OutOfCredits } from "./credits";
import type { Db } from "./db";
import { rowsOf } from "./db";

// Reserves up to `want` credits in one statement and returns how many it got (0 = out of credits).
// Atomic: the update locks the user's row, so parallel work can't reserve the same credits.
// Idempotent on `id`: a retried call returns the first result. Frees expired holds on the way.
// Uses PostgreSQL 18's RETURNING old/new.
export async function reserve(
	db: Db,
	userId: string,
	owner: string,
	id: string,
	want: number,
	ttlMs = 2 * 60 * 60_000,
): Promise<number> {
	if (!Number.isFinite(want)) throw new Error(`reserve: bad amount ${want}`);
	const run = async () =>
		rowsOf<{ amount: number }>(
			await db.execute(sql`
			with gone as (
				delete from credit_hold
				where user_id = ${userId} and expires_at < now()
					and not exists (select 1 from credit_hold where id = ${id})
				returning amount
			), up as (
				update user_credit set
					plan = case when ${ended()} then 'basic' else plan end,
					monthly = case when ${ended()} then ${BASIC} else monthly end,
					granted = case when ${ended()} then ${BASIC} else granted end,
					period_end = case when ${ended()} then now() + interval '1 month' else period_end end,
					held = held - (select coalesce(sum(amount), 0) from gone) + greatest(0, least(${want}::int,
						(case when ${ended()} then ${BASIC} else monthly end) + extra
						- (held - (select coalesce(sum(amount), 0) from gone))))
				where user_id = ${userId} and not exists (select 1 from credit_hold where id = ${id})
				returning new.held - old.held + (select coalesce(sum(amount), 0) from gone) as granted
			), ins as (
				insert into credit_hold (id, owner, user_id, amount, expires_at)
				select ${id}, ${owner}, ${userId}, granted, now() + make_interval(secs => ${ttlMs / 1000})
				from up where granted > 0
				returning amount
			)
			select amount from ins
			union all
			select amount from credit_hold where id = ${id}`),
		);
	let [row] = await run();
	// Nothing: out of credits, or a user with no row yet (credits() makes it).
	if (!row) {
		await credits(db, userId);
		[row] = await run();
	}
	return Number(row?.amount ?? 0);
}

// Ends `owner`'s holds and charges the real cost, in one statement. A repeated key changes nothing.
// cost 0 only frees the holds. Plan credits go first; bought ones may dip below 0 by the overshoot.
export async function settle(
	db: Db,
	userId: string,
	owner: string,
	key: string,
	cost: number,
	reason: "chat" | "computer" | "media",
	note?: string,
) {
	// A bad cost (NaN, Infinity) must fail loudly, not charge 0 or poison the balance.
	if (!Number.isFinite(cost))
		throw new Error(`settle: bad cost ${cost} for ${key}`);
	const c = Math.max(0, Math.ceil(cost));
	await db.execute(sql`
		with h as (
			delete from credit_hold where owner = ${owner} and user_id = ${userId} returning amount
		), l as (
			insert into credit_ledger (id, user_id, delta, reason, note)
			select ${key}, ${userId}, ${-c}, ${reason}, ${note ?? null} where ${c} > 0
			on conflict (id) do nothing
			returning 1
		)
		update user_credit set
			held = held - (select coalesce(sum(amount), 0) from h),
			monthly = monthly - case when exists (select 1 from l) then least(greatest(monthly, 0), ${c}) else 0 end,
			extra = extra - case when exists (select 1 from l) then ${c} - least(greatest(monthly, 0), ${c}) else 0 end
		where user_id = ${userId}`);
}

// Computer time: billed by the second from E2B's own run lengths (billComputer in computer.ts). While it
// runs, each window of IDLE_MS (E2B keeps it on that long after each connect) holds that window's credits,
// so a user with none can't start or keep it running. Holds are freed when the run is billed.
// How long E2B keeps the computer on after each connect; one hold window.
export const IDLE_MS = 10 * 60_000;
export const computerOwner = (userId: string) => `computer:${userId}`;

// Each window keeps its own hold until billComputer settles the run (time used stays reserved),
// plus one "next" hold for the window ahead. A call in a window that is already held passes,
// even at 0 available, since that hold covers it; a new window needs credits left.
export async function prepayComputer(db: Db, userId: string, idleMs: number) {
	const owner = computerOwner(userId);
	const id = `computer:${userId}:${Math.floor(Date.now() / idleMs)}`;
	const held = rowsOf(
		await db.execute(sql`select 1 from credit_hold where id = ${id}`),
	);
	if (held.length) return;
	const me = await credits(db, userId);
	if (me.available <= 0) throw new OutOfCredits();
	const pc = await computerRow(db, userId);
	const { perMin } = SIZES[pc?.size ?? me.computerSize];
	const window = Math.ceil(idleMs / 60_000) * perMin;
	const day = 24 * 60 * 60_000;
	await reserve(db, userId, owner, id, window, day);
	await reserve(db, userId, owner, `computer:${userId}:next`, window, day);
}

// Credits reserved before work whose cost isn't known yet (a turn, a media call).
// `owner` groups a turn's chunks; a hold past `expiresAt` is freed by the next reserve.
export const creditHold = pgTable(
	"credit_hold",
	{
		id: text("id").primaryKey(),
		owner: text("owner").notNull(),
		userId: text("user_id").notNull(),
		amount: integer("amount").notNull(),
		expiresAt: timestamp("expires_at").notNull(),
	},
	(t) => [
		index("credit_hold_owner_idx").on(t.owner),
		index("credit_hold_user_idx").on(t.userId, t.expiresAt),
	],
);

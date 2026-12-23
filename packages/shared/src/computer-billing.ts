import { sql } from "drizzle-orm";
import { perMinOf } from "./computer-sizes";
import { computerOn, sandboxOf } from "./computer-state";
import { computerOwner, IDLE_MS, settle } from "./credit-holds";
import { charge } from "./credits";
import { type Db, rowsOf } from "./db";
import { utc } from "./time";

type RunEvent = {
	id: string;
	timestamp: string;
	eventData?: {
		execution?: {
			execution_time?: number;
			vcpu_count?: number;
			memory_mb?: number;
		};
	} | null;
};

// Bills the computer by the second, like E2B bills us: each paused or killed event carries that run's
// exact length (ms) and size, which sets the price. Charged once per event (keyed by its id) and only
// after `computer_paid_until`, so runs paid under the old prepaid windows aren't charged again. Holds are freed once it's off.
// Runs on E2B's lifecycle webhook (apps/backend/src/computer-webhook.ts), a pause from the app, a start,
// or the plan page; without the webhook an idle timeout waits for one of the others (E2B keeps events 7 days).
export async function billComputer(db: Db, userId: string) {
	const sandboxId = await sandboxOf(db, userId);
	if (!sandboxId) return 0;
	const [mark] = rowsOf<{ computer_paid_until: string | null }>(
		await db.execute(
			sql`select computer_paid_until from user_credit where user_id = ${userId}`,
		),
	);
	const from = mark?.computer_paid_until
		? utc(mark.computer_paid_until).getTime()
		: 0;
	const res = await fetch(
		`https://api.${process.env.E2B_DOMAIN ?? "e2b.app"}/events/sandboxes/${sandboxId}?types=sandbox.lifecycle.paused&types=sandbox.lifecycle.killed&limit=100`,
		{ headers: { "X-API-Key": process.env.E2B_API_KEY ?? "" } },
	);
	if (!res.ok) throw new Error(`e2b events: ${res.status}`);
	const body = (await res.json()) as RunEvent[] | { items?: RunEvent[] };
	const events = Array.isArray(body) ? body : (body.items ?? []);
	let last = from;
	for (const e of events) {
		const at = Date.parse(e.timestamp);
		const run = e.eventData?.execution;
		const ms = Number(run?.execution_time);
		if (!(at > from) || !(ms > 0)) continue;
		await charge(
			db,
			userId,
			`computer:${e.id}`,
			Math.ceil((ms / 60_000) * perMinOf(run?.vcpu_count, run?.memory_mb)),
			"computer",
			`${Math.round(ms / 1000)}s on the computer`,
		);
		last = Math.max(last, at);
	}
	// Windows that ended by the last billed run are paid: free their holds even if it's on again.
	await db.execute(sql`
		with h as (
			delete from credit_hold where owner = ${computerOwner(userId)}
				and id ~ ':[0-9]+$'
				and (substring(id from '[0-9]+$')::bigint + 1) * ${IDLE_MS}::bigint <= ${last}::bigint
			returning amount
		)
		update user_credit set held = held - (select coalesce(sum(amount), 0) from h)
		where user_id = ${userId}`);
	if (last > from)
		await db.execute(sql`
			update user_credit set computer_paid_until = greatest(coalesce(computer_paid_until, to_timestamp(0)::timestamp), to_timestamp(${last / 1000}::double precision)::timestamp)
			where user_id = ${userId}`);
	if (!(await computerOn(db, userId)))
		await settle(
			db,
			userId,
			computerOwner(userId),
			`computer-free:${userId}:${Date.now()}`,
			0,
			"computer",
		);
	return last; // the newest billed run's end (ms)
}

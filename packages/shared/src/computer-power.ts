import { eq, sql } from "drizzle-orm";
import { computerOwner, IDLE_MS, settle } from "./credit-holds";
import { COMPUTER_PER_MIN, charge } from "./credits";
import { type Db, rowsOf } from "./db";
import { userComputer } from "./schema";
import { utc } from "./time";

// The user's computer, if they have one.
export async function sandboxOf(db: Db, userId: string) {
	const [row] = await db
		.select({ sandboxId: userComputer.sandboxId })
		.from(userComputer)
		.where(eq(userComputer.userId, userId));
	return row?.sandboxId;
}

export async function computerOn(db: Db, userId: string) {
	const sandboxId = await sandboxOf(db, userId);
	if (!sandboxId) return false;
	const { Sandbox } = await import("e2b");
	const info = await Sandbox.getInfo(sandboxId).catch(() => null);
	return info?.state === "running";
}

export async function pauseComputer(db: Db, userId: string) {
	const sandboxId = await sandboxOf(db, userId);
	if (!sandboxId) return false;
	const { Sandbox, ServiceBusyError } = await import("e2b");
	// E2B can refuse a pause briefly with 503: retry.
	for (let attempt = 1; ; attempt++) {
		try {
			await Sandbox.pause(sandboxId);
			// E2B records the run's length a moment after the pause.
			setTimeout(
				() =>
					void billComputer(db, userId).catch((e) =>
						console.error("computer billing failed", e),
					),
				5000,
			);
			return true;
		} catch (error) {
			if (!(error instanceof ServiceBusyError) || attempt === 3) throw error;
			await new Promise((r) => setTimeout(r, 1000 * attempt));
		}
	}
}

export type RunEvent = {
	id: string;
	timestamp: string;
	eventData?: { execution?: { execution_time?: number } } | null;
};

// Bills the computer by the second, like E2B bills us: each paused or killed event carries that run's
// exact length (ms). Charged once per event (keyed by its id) and only after `computer_paid_until`, so runs
// paid under the old prepaid windows aren't charged again. Holds are freed once it's off.
// Runs on E2B's lifecycle webhook (apps/backend/src/computer-webhook.ts), a pause from the app, a start,
// or the plan page; without the webhook an idle timeout waits for one of the others (E2B keeps events 7 days).
export async function billComputer(db: Db, userId: string) {
	const sandboxId = await sandboxOf(db, userId);
	if (!sandboxId) return;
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
		const ms = Number(e.eventData?.execution?.execution_time);
		if (!(at > from) || !(ms > 0)) continue;
		await charge(
			db,
			userId,
			`computer:${e.id}`,
			Math.ceil((ms / 60_000) * COMPUTER_PER_MIN),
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
}

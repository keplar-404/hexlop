// The lock on a computer that is changing size. It's short and renewed while the copy runs, so a server
// that dies mid-copy blocks the user for two minutes at most; the next use then puts things right.
import { and, eq, isNull, lt, or } from "drizzle-orm";
import type { Db } from "./db";
import { userComputer } from "./schema";

export const LEASE_MS = 2 * 60_000;
const BEAT_MS = 30_000;
type Row = typeof userComputer.$inferSelect;

// Takes the computer for a move; undefined when one is already running or there is no computer.
export async function claimMove(db: Db, userId: string) {
	const free = or(
		isNull(userComputer.movingUntil),
		lt(userComputer.movingUntil, new Date()),
	);
	const [row] = await db
		.update(userComputer)
		.set({ movingUntil: new Date(Date.now() + LEASE_MS) })
		.where(and(eq(userComputer.userId, userId), free))
		.returning();
	return row;
}

// Renews the lock, and the time both computers stay on, until stop(). After a crash both turn
// themselves off, so nothing keeps costing money.
export function keepMove(db: Db, row: Row, sandboxIds: () => string[]) {
	let until = row.movingUntil as Date;
	let last: Promise<unknown> = Promise.resolve();
	// Only while the lock is still ours: another server may have taken over a move it thought dead.
	const write = async (values: Partial<Row>) => {
		const rows = await db
			.update(userComputer)
			.set(values)
			.where(
				and(
					eq(userComputer.userId, row.userId),
					eq(userComputer.movingUntil, until),
				),
			)
			.returning();
		if (!rows[0]) throw new Error("this move was taken over");
		if (values.movingUntil) until = values.movingUntil;
	};
	// One write at a time: each one checks the time the one before it wrote.
	const set = (values: Partial<Row>) => {
		const next = last.then(() => write(values));
		last = next.catch(() => {});
		return next;
	};
	const beat = async () => {
		const { Sandbox } = await import("e2b");
		await Promise.all([
			set({ movingUntil: new Date(Date.now() + LEASE_MS) }),
			...sandboxIds().map((id) => Sandbox.setTimeout(id, LEASE_MS)),
		]);
	};
	const t = setInterval(() => {
		void beat().catch((e) => console.error("move not renewed", e));
	}, BEAT_MS);
	return {
		set,
		stop: async () => {
			clearInterval(t);
			await last;
		},
	};
}

// The computers a move left behind: one made to replace `id`, or the one `id` replaced.
export async function removeLeftovers(userId: string, id: string) {
	const { Sandbox } = await import("e2b");
	const from = (await Sandbox.getInfo(id).catch(() => null))?.metadata
		.movedFrom;
	const list = Sandbox.list({ query: { metadata: { userId } } });
	while (list.hasNext)
		for (const s of await list.nextItems())
			if (
				s.metadata.userId === userId &&
				s.sandboxId !== id &&
				(s.metadata.movedFrom === id || s.sandboxId === from)
			)
				await Sandbox.kill(s.sandboxId);
}

// A lock that ran out: the server died mid-move. The row's computer is whole; free it for use.
export const wasCut = (row?: Pick<Row, "movingUntil">) =>
	!!row?.movingUntil && row.movingUntil <= new Date();

export async function repairMove(db: Db, row: Row) {
	const { NotFoundError, Sandbox } = await import("e2b");
	const mine = await claimMove(db, row.userId);
	if (!mine) return; // someone else is on it
	const lock = keepMove(db, mine, () => []);
	let done = false;
	try {
		await removeLeftovers(row.userId, mine.sandboxId);
		await Sandbox.connect(mine.sandboxId, { timeoutMs: LEASE_MS })
			.then((sbx) => sbx.commands.run(OPEN_HOME, { user: "root" }))
			.catch((e) => {
				// Gone on E2B's side: userDesktop makes a new one.
				if (!(e instanceof NotFoundError)) throw e;
			});
		done = true;
	} finally {
		await lock.stop();
		// Not done: still "cut", so the next use tries again.
		await lock.set({ movingUntil: done ? null : new Date(0) });
	}
}

// Undoes what the copy did to the old computer (PACK in computer-resize.ts).
export const OPEN_HOME = "chmod 755 /home; rm -f /tmp/hexlop-move.tgz";

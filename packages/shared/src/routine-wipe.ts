// Deletes routines, or only their runs, with everything a run left behind.
import { and, eq, inArray, type SQL } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { Db } from "./db";
import { chatPrefix } from "./files";
import { deletePrefix } from "./r2";
import { routineTrigger } from "./routine-triggers";
import { routine, routineApproval, routineRun } from "./routines";
import { agentEvent, chat } from "./schema";

export type Writes = [BatchItem<"pg">, ...BatchItem<"pg">[]];
export type WipeOpts = {
	end: (sessionId: string) => Promise<unknown>;
	atomic: (writes: (d: Db) => Writes) => Promise<unknown>;
	/** Deletes an app-event trigger at Composio. */
	dropTrigger: (triggerId: string) => Promise<unknown>;
};

// The user's own routines matching `where`. Returns their run chat ids, or null when none matched.
export async function wipeRoutines(
	db: Db,
	userId: string,
	where: SQL,
	opts: WipeOpts,
) {
	// Paused first, so the schedule can't start a run meanwhile.
	const found = await db
		.update(routine)
		.set({ enabled: false, nextRunAt: null })
		.where(and(eq(routine.userId, userId), where))
		.returning({ id: routine.id });
	if (!found.length) return null;
	const ids = found.map((r) => r.id);
	const triggers = await db
		.select({ id: routineTrigger.triggerId })
		.from(routineTrigger)
		.where(inArray(routineTrigger.routineId, ids));
	for (const t of triggers)
		await opts
			.dropTrigger(t.id)
			.catch((e) => console.error("trigger not deleted", t.id, e));
	const chatIds = await wipeRuns(
		db,
		userId,
		inArray(routineRun.routineId, ids),
		opts,
	);
	// Their trigger rows go with them (cascade).
	await db
		.delete(routine)
		.where(and(eq(routine.userId, userId), inArray(routine.id, ids)));
	return chatIds;
}

// Routine runs matching `where` (the user's own only): sessions ended, files, chats,
// events, drafts and run rows gone. The routines themselves stay. Returns the run chat ids.
// ponytail: ends every run's session 5 at a time; skip already-ended runs if a busy agent's clear gets slow.
export async function wipeRuns(
	db: Db,
	userId: string,
	where: SQL,
	opts: Pick<WipeOpts, "end" | "atomic">,
) {
	const runs = await db
		.select({
			id: routineRun.id,
			chatId: routineRun.chatId,
			sessionId: routineRun.sessionId,
		})
		.from(routineRun)
		.where(and(eq(routineRun.userId, userId), where));
	if (!runs.length) return [];
	// Failures are logged, never block; five at a time to spare eve and R2.
	for (let i = 0; i < runs.length; i += 5)
		await Promise.all(
			runs
				.slice(i, i + 5)
				.flatMap((run) => [
					run.sessionId &&
						opts
							.end(run.sessionId)
							.catch((e) => console.error("end session", run.sessionId, e)),
					deletePrefix(chatPrefix(userId, run.chatId)).catch((e) =>
						console.error("run files kept", run.chatId, e),
					),
				]),
		);
	const runIds = runs.map((r) => r.id);
	const chatIds = runs.map((r) => r.chatId);
	const sessionIds = runs.flatMap((r) => (r.sessionId ? [r.sessionId] : []));
	// Empty inArray is `false` in drizzle, so no session ids deletes no events.
	await opts.atomic((d) => [
		d
			.delete(agentEvent)
			.where(
				and(
					eq(agentEvent.userId, userId),
					inArray(agentEvent.sessionId, sessionIds),
				),
			),
		d
			.delete(chat)
			.where(and(eq(chat.userId, userId), inArray(chat.id, chatIds))),
		d
			.delete(routineApproval)
			.where(
				and(
					eq(routineApproval.userId, userId),
					inArray(routineApproval.runId, runIds),
				),
			),
		d
			.delete(routineRun)
			.where(
				and(eq(routineRun.userId, userId), inArray(routineRun.id, runIds)),
			),
	]);
	return chatIds;
}

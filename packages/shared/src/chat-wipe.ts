import { and, eq, inArray, type SQL } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { removeChatUsers, sessionTree } from "./agent-users";
import type { Db } from "./db";
import { chatPrefix } from "./files";
import { ownChat } from "./own-chat";
import { deletePrefix } from "./r2";
import { routineApproval, routineRun } from "./routines";
import { agentEvent, chat } from "./schema";
import { slackThread, threadsOfAgent } from "./slack";

export type Writes = [BatchItem<"pg">, ...BatchItem<"pg">[]];

export async function wipeChat(
	db: Db,
	userId: string,
	chatId: string,
	opts: {
		keep: boolean;
		end: (sessionId: string) => Promise<unknown>;
		atomic: (writes: (d: Db) => Writes) => Promise<unknown>;
	},
) {
	const [row] = await db
		.select({
			eveSessionId: chat.eveSessionId,
			pastSessions: chat.pastSessions,
			admin: chat.admin,
		})
		.from(chat)
		.where(ownChat(chatId, userId));
	if (!row) return "not-found" as const;
	if (row.admin && !opts.keep) return "admin" as const;
	// The agent's Slack threads have sessions of their own.
	const inSlack = threadsOfAgent(userId, chatId);
	const threads = await db.select().from(slackThread).where(inSlack);
	const live = threads.flatMap((t) => t.sessions);
	if (row.eveSessionId) live.push(row.eveSessionId);
	// A failure here must not block removing the user's data.
	for (const sid of live)
		await opts.end(sid).catch((e) => console.error("end session", sid, e));
	await deletePrefix(chatPrefix(userId, chatId))
		.then(({ failed }) => {
			if (failed.length)
				console.error("chat files kept", chatId, failed.length);
		})
		.catch((e) => console.error("chat files kept", chatId, e));
	// Read before their rows go. Earlier sessions (replaced after an idle timeout) go too.
	const sessions = (
		await Promise.all(
			[...row.pastSessions, ...live].map((s) => sessionTree(db, userId, s)),
		)
	).flat();
	// Caller runs these in one transaction or batch (neon-http has no transactions).
	await opts.atomic((d) => {
		const mine = ownChat(chatId, userId);
		const row = opts.keep
			? d.update(chat).set({ eveSessionId: null, pastSessions: [] }).where(mine)
			: d.delete(chat).where(mine);
		return sessions.length
			? [
					d
						.delete(agentEvent)
						.where(
							and(
								eq(agentEvent.userId, userId),
								inArray(agentEvent.sessionId, sessions),
							),
						),
					d.delete(slackThread).where(inSlack),
					row,
				]
			: [d.delete(slackThread).where(inSlack), row];
	});
	void removeChatUsers(db, userId, sessions).catch((e) =>
		console.error("chat agent users kept", chatId, e),
	);
	return "ok" as const;
}

// Routine runs matching `where` (the user's own only): sessions ended, files, chats,
// events, drafts and run rows gone. The routines themselves stay. Returns the run chat ids.
// ponytail: ends every run's session 5 at a time; skip already-ended runs if a busy agent's clear gets slow.
export async function wipeRuns(
	db: Db,
	userId: string,
	where: SQL,
	opts: {
		end: (sessionId: string) => Promise<unknown>;
		atomic: (writes: (d: Db) => Writes) => Promise<unknown>;
	},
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

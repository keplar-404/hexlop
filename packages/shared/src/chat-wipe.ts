import { and, eq, inArray } from "drizzle-orm";
import { removeChatUsers, sessionTree } from "./agent-users";
import type { Db } from "./db";
import { chatPrefix } from "./files";
import { ownChat } from "./own-chat";
import { deletePrefix } from "./r2";
import { type WipeOpts, wipeRoutines } from "./routine-wipe";
import { routine } from "./routines";
import { agentEvent, chat } from "./schema";
import { slackThread, threadsOfAgent } from "./slack";

export async function wipeChat(
	db: Db,
	userId: string,
	chatId: string,
	opts: WipeOpts & { keep: boolean },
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
	// First: without their agent they would run on, in no list where the user could stop them.
	if (!opts.keep)
		await wipeRoutines(db, userId, eq(routine.agentId, chatId), opts);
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

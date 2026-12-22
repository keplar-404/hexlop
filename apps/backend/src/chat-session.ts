import { agentEvent, chat } from "@repo/shared/schema";
import { and, eq, sql } from "drizzle-orm";
import { db } from "./db";

// Past sessions a chat keeps (each one's turns stay readable); older ones are dropped.
export const MAX_PAST_SESSIONS = 20;

// True when another user already uses `sessionId` (its events or one of their chats), so it
// can't be attached to this user's chat or routine run. Answered as a plain 404 by callers.
export async function sessionTaken(userId: string, sessionId: string) {
	const [theirs] = await db
		.select({ userId: agentEvent.userId })
		.from(agentEvent)
		.where(
			and(
				eq(agentEvent.sessionId, sessionId),
				// Rows without an owner yet (a new session) never block its own user.
				sql`${agentEvent.userId} is not null and ${agentEvent.userId} <> ${userId}`,
			),
		)
		.limit(1);
	if (theirs) return true;
	const [taken] = await db
		.select({ id: chat.id })
		.from(chat)
		.where(
			and(eq(chat.eveSessionId, sessionId), sql`${chat.userId} <> ${userId}`),
		)
		.limit(1);
	return !!taken;
}

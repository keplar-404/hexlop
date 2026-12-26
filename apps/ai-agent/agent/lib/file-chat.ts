import { chat } from "@repo/shared/schema";
import { and, eq } from "drizzle-orm";
import { appUserId, db } from "./db";

type Auth = Parameters<typeof appUserId>[0] & {
	attributes?: Record<string, unknown>;
};

// The user's chat that a session's files are kept in.
export async function chatOf(ctx: {
	session: { id: string; auth: { current?: Auth | null } };
}) {
	const auth = ctx.session.auth.current;
	const userId = appUserId(auth);
	if (!userId) return null;
	// A Slack thread is its own session: its files go to the agent's chat, named by our own channel.
	const { slack, chat: chatId } = auth?.attributes ?? {};
	const here =
		slack && typeof chatId === "string"
			? eq(chat.id, chatId)
			: eq(chat.eveSessionId, ctx.session.id);
	const [own] = await db()
		.select({ id: chat.id })
		.from(chat)
		.where(and(here, eq(chat.userId, userId)));
	return own ? { userId, chatId: own.id } : null;
}

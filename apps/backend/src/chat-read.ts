import { zValidator } from "@hono/zod-validator";
import { MAX_PAST_SESSIONS } from "@repo/shared/chat-session";
import { ownChat } from "@repo/shared/own-chat";
import { chat } from "@repo/shared/schema";
import { Hono } from "hono";
import { z } from "zod";
import type { Env } from "./auth";
import { sessionEvents, toEvents } from "./chat-events";
import { db } from "./db";
import { uuidParam as chatId } from "./params";

export const chatRead = new Hono<Env>()
	// `after`: only events newer than the browser cache (Neon bills egress).
	.get(
		"/:id",
		chatId,
		zValidator(
			"query",
			z.object({ after: z.coerce.number().int().min(-1).optional() }),
		),
		async (c) => {
			const [row] = await db
				.select()
				.from(chat)
				.where(ownChat(c.req.valid("param").id, c.get("user").id));
			if (!row) return c.json({ error: "Not found" }, 404);
			// Token deltas aren't saved; eve rebuilds state without them.
			const after = c.req.valid("query").after ?? -1;
			const rows = row.eveSessionId
				? await sessionEvents(row.eveSessionId, c.get("user").id, after)
				: [];
			return c.json({ chat: row, events: toEvents(rows) }, 200);
		},
	)
	// Earlier sessions' events (they never change): their turns show with steps and files.
	.get("/:id/past", chatId, async (c) => {
		const userId = c.get("user").id;
		const [row] = await db
			.select({ pastSessions: chat.pastSessions })
			.from(chat)
			.where(ownChat(c.req.valid("param").id, userId));
		if (!row) return c.json({ error: "Not found" }, 404);
		const sessions = await Promise.all(
			row.pastSessions.slice(-MAX_PAST_SESSIONS).map(async (sessionId) => ({
				sessionId,
				events: toEvents(await sessionEvents(sessionId, userId, -1)),
			})),
		);
		return c.json({ sessions }, 200);
	});

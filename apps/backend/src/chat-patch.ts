import { zValidator } from "@hono/zod-validator";
import { MAX_MEMORY_CHARS, memoryFacts } from "@repo/shared/memory";
import { ownChat } from "@repo/shared/own-chat";
import { agentEvent, chat } from "@repo/shared/schema";
import { and, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import type { Env } from "./auth";
import { ownsAvatar } from "./avatars";
import { avatar, instructions } from "./chat-fields";
import { db } from "./db";
import { uuidParam as chatId } from "./params";

export const chatPatch = new Hono<Env>().patch(
	"/:id",
	chatId,
	zValidator(
		"json",
		z
			.object({
				eveSessionId: z.string().min(1).max(200).optional(),
				title: z.string().trim().min(1).max(200).optional(),
				instructions,
				avatar,
				memory: z.string().max(MAX_MEMORY_CHARS).optional(),
				// The memory the editor started from: a save the agent made since wins.
				memoryWas: z.string().max(MAX_MEMORY_CHARS).optional(),
			})
			.refine((b) => Object.values(b).some((v) => v !== undefined))
			.refine((b) => (b.memory === undefined) === (b.memoryWas === undefined)),
	),
	async (c) => {
		const { memory, memoryWas, ...rest } = c.req.valid("json");
		const id = c.req.valid("param").id;
		const userId = c.get("user").id;
		if (rest.avatar && !(await ownsAvatar(userId, rest.avatar)))
			return c.json({ error: "Unknown avatar" }, 400);
		// A session already used by another user can't be attached (reads filter by owner anyway;
		// this keeps it a plain 404 instead of a constraint error that says the id exists).
		if (rest.eveSessionId) {
			const [theirs] = await db
				.select({ userId: agentEvent.userId })
				.from(agentEvent)
				.where(
					and(
						eq(agentEvent.sessionId, rest.eveSessionId),
						// Rows without an owner yet (a new session) never block its own user.
						sql`${agentEvent.userId} is not null and ${agentEvent.userId} <> ${userId}`,
					),
				)
				.limit(1);
			const [taken] = await db
				.select({ id: chat.id })
				.from(chat)
				.where(
					and(
						eq(chat.eveSessionId, rest.eveSessionId),
						sql`${chat.userId} <> ${userId}`,
					),
				)
				.limit(1);
			if (theirs || taken) return c.json({ error: "Not found" }, 404);
		}
		const [row] = await db
			.update(chat)
			.set({
				...rest,
				// A new session replaces an ended one: keep the old one's turns reachable.
				// ponytail: grows by one per idle timeout; cap it if a chat ever collects hundreds.
				...(rest.eveSessionId
					? {
							pastSessions: sql`case when ${chat.eveSessionId} is not null and ${chat.eveSessionId} <> ${rest.eveSessionId} then array_append(${chat.pastSessions}, ${chat.eveSessionId}) else ${chat.pastSessions} end`,
						}
					: {}),
				...(memory === undefined
					? {}
					: { memory: memoryFacts(memory).join("\n") }),
			})
			.where(
				and(
					eq(chat.id, id),
					eq(chat.userId, userId),
					memoryWas === undefined ? undefined : eq(chat.memory, memoryWas),
				),
			)
			.returning({ id: chat.id });
		if (row) return c.json({ id: row.id }, 200);
		if (memoryWas !== undefined) {
			const [mine] = await db
				.select({ id: chat.id })
				.from(chat)
				.where(ownChat(id, userId));
			if (mine)
				return c.json(
					{
						error:
							"The agent changed its memory meanwhile. Reopen and try again.",
					},
					409,
				);
		}
		return c.json({ error: "Not found" }, 404);
	},
);

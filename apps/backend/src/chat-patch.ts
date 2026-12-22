import { zValidator } from "@hono/zod-validator";
import { MAX_MEMORY_CHARS, memoryFacts } from "@repo/shared/memory";
import { ownChat } from "@repo/shared/own-chat";
import { chat } from "@repo/shared/schema";
import { and, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import type { Env } from "./auth";
import { ownsAvatar } from "./avatars";
import { avatar, instructions } from "./chat-fields";
import { MAX_PAST_SESSIONS, sessionTaken } from "./chat-session";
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
		if (rest.eveSessionId && (await sessionTaken(userId, rest.eveSessionId)))
			return c.json({ error: "Not found" }, 404);
		const [row] = await db
			.update(chat)
			.set({
				...rest,
				// A new session replaces an ended one: keep the old one's turns reachable,
				// the newest MAX_PAST_SESSIONS of them (the past route reads each one).
				...(rest.eveSessionId
					? {
							pastSessions: sql`case when ${chat.eveSessionId} is not null and ${chat.eveSessionId} <> ${rest.eveSessionId} then (array_append(${chat.pastSessions}, ${chat.eveSessionId}))[greatest(cardinality(${chat.pastSessions}) + 2 - ${MAX_PAST_SESSIONS}, 1):] else ${chat.pastSessions} end`,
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

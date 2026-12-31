import { zValidator } from "@hono/zod-validator";
import { runAppAction } from "@repo/shared/app-files";
import { ownChat } from "@repo/shared/own-chat";
import { decideDraft } from "@repo/shared/routine-decide";
import { routineRun } from "@repo/shared/routines";
import { chat } from "@repo/shared/schema";
import { and, eq, isNull } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import type { Env } from "./auth";
import { sessionTaken } from "./chat-session";
import { composio } from "./composio";
import { db } from "./db";
import { uuidParam as id } from "./params";

export const routineApprovals = new Hono<Env>()
	.patch(
		"/runs/:id",
		id,
		zValidator("json", z.object({ sessionId: z.string().min(1).max(200) })),
		async (c) => {
			const userId = c.get("user").id;
			const { sessionId } = c.req.valid("json");
			// Another user's session can't be attached (the same check as PATCH /api/chats/:id).
			if (await sessionTaken(userId, sessionId))
				return c.json({ error: "Not found" }, 404);
			// Only a run that has no session yet: a session id is set once.
			const [run] = await db
				.update(routineRun)
				.set({ sessionId })
				.where(
					and(
						eq(routineRun.id, c.req.valid("param").id),
						eq(routineRun.userId, userId),
						isNull(routineRun.sessionId),
					),
				)
				.returning({ chatId: routineRun.chatId });
			if (!run) return c.json({ error: "Not found" }, 404);
			await db
				.update(chat)
				.set({ eveSessionId: sessionId })
				.where(ownChat(run.chatId, userId));
			return c.json({ ok: true }, 200);
		},
	)
	.post(
		"/approvals/:id",
		id,
		zValidator(
			"json",
			z.object({
				decision: z.enum(["approve", "cancel"]),
				edits: z.record(z.string().max(200), z.string().max(50_000)).optional(),
			}),
		),
		async (c) => {
			const userId = c.get("user").id;
			const { decision, edits } = c.req.valid("json");
			const done = await decideDraft(
				db,
				userId,
				c.req.valid("param").id,
				decision,
				(user, action) => runAppAction(composio(), user, action),
				edits,
			);
			if (!done)
				return c.json(
					{ error: "This draft was already handled or expired." },
					409,
				);
			return c.json(done, done.status === "failed" ? 502 : 200);
		},
	);

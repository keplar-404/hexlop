import { zValidator } from "@hono/zod-validator";
import { charge } from "@repo/shared/credits";
import { ownChat } from "@repo/shared/own-chat";
import {
	APPROVAL_TTL_MS,
	routineApproval,
	routineRun,
} from "@repo/shared/routines";
import { chat } from "@repo/shared/schema";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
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
	// Claimed in one update, so a double click acts once.
	.post(
		"/approvals/:id",
		id,
		zValidator("json", z.object({ decision: z.enum(["approve", "cancel"]) })),
		async (c) => {
			const userId = c.get("user").id;
			const { decision } = c.req.valid("json");
			const [a] = await db
				.update(routineApproval)
				.set({
					status: decision === "approve" ? "approved" : "cancelled",
					decidedAt: new Date(),
				})
				.where(
					and(
						eq(routineApproval.id, c.req.valid("param").id),
						eq(routineApproval.userId, userId),
						eq(routineApproval.status, "pending"),
						gt(
							routineApproval.createdAt,
							new Date(Date.now() - APPROVAL_TTL_MS),
						),
					),
				)
				.returning();
			if (!a)
				return c.json(
					{ error: "This draft was already handled or expired." },
					409,
				);
			// The run waited only on drafts: with none left, it counts as done.
			const settle = () =>
				db.execute(sql`
				update user_routine_run set status = 'ok'
				where id = ${a.runId} and user_id = ${userId} and status = 'needs_you'
				and not exists (select 1 from user_routine_approval where run_id = ${a.runId} and status = 'pending')`);
			if (decision === "cancel" || !a.action) {
				await settle();
				return c.json({ status: a.status, chatId: a.chatId }, 200);
			}
			const r = await composio()
				.tools.execute(a.action.tool, {
					userId,
					arguments: a.action.arguments,
					dangerouslySkipVersionCheck: true,
				})
				.catch((e: Error) => ({
					successful: false,
					error: e.message,
					data: null,
				}));
			const ok = r.successful === true;
			// The app action costs like one in a chat (toolCredits in the agent); once per draft.
			await charge(db, userId, `app-action:${a.id}`, 1, "chat", "App action");
			const result = ok
				? JSON.stringify(r.data ?? {}).slice(0, 2000)
				: String(r.error ?? "The action failed.").slice(0, 2000);
			await db
				.update(routineApproval)
				.set({ status: ok ? "done" : "failed", result })
				.where(eq(routineApproval.id, a.id));
			// Done only after the action worked; a failed action fails the run, so it shows.
			if (ok) await settle();
			else
				await db
					.update(routineRun)
					.set({
						status: "failed",
						error: `Approved action failed: ${result}`.slice(0, 500),
					})
					.where(
						and(eq(routineRun.id, a.runId), eq(routineRun.userId, userId)),
					);
			return c.json(
				{ status: ok ? "done" : "failed", result, chatId: a.chatId },
				ok ? 200 : 502,
			);
		},
	);

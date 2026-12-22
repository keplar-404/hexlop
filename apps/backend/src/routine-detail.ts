import {
	APPROVAL_TTL_MS,
	routine,
	routineApproval,
	routineRun,
} from "@repo/shared/routines";
import { chat } from "@repo/shared/schema";
import { and, count, desc, eq, getTableColumns, gt, sql } from "drizzle-orm";
import { Hono } from "hono";
import type { Env } from "./auth";
import { statusSql } from "./chat-events";
import { db } from "./db";
import { uuidParam as id } from "./params";
import { mine } from "./routines-lib";

export const routineDetail = new Hono<Env>().get("/:id", id, async (c) => {
	const userId = c.get("user").id;
	const rid = c.req.valid("param").id;
	const [r] = await db
		.select({
			...getTableColumns(routine),
			// Event routines: the watched app, for its logo and trigger line (trigger module).
			app: sql<
				string | null
			>`(select t.app from user_routine_trigger t where t.routine_id = "user_routine"."id")`,
		})
		.from(routine)
		.where(mine(userId, rid));
	if (!r) return c.json({ error: "Not found" }, 404);
	const [stats, runs, approvals] = await Promise.all([
		db
			.select({ status: routineRun.status, n: count() })
			.from(routineRun)
			.where(and(eq(routineRun.routineId, rid), eq(routineRun.userId, userId)))
			.groupBy(routineRun.status),
		db
			.select({
				id: routineRun.id,
				chatId: routineRun.chatId,
				trigger: routineRun.trigger,
				status: routineRun.status,
				error: routineRun.error,
				startedAt: routineRun.startedAt,
				endedAt: routineRun.endedAt,
				// The run's last reply, one line in the runs timeline.
				summary: statusSql(chat.eveSessionId, 160),
			})
			.from(routineRun)
			.leftJoin(chat, eq(chat.id, routineRun.chatId))
			.where(and(eq(routineRun.routineId, rid), eq(routineRun.userId, userId)))
			.orderBy(desc(routineRun.startedAt))
			.limit(50),
		db
			.select({
				id: routineApproval.id,
				runId: routineApproval.runId,
				chatId: routineApproval.chatId,
				title: routineApproval.title,
				summary: routineApproval.summary,
				preview: routineApproval.preview,
				kind: sql<
					"app" | "chat"
				>`case when ${routineApproval.action} is null then 'chat' else 'app' end`,
				createdAt: routineApproval.createdAt,
			})
			.from(routineApproval)
			.where(
				and(
					eq(routineApproval.routineId, rid),
					eq(routineApproval.userId, userId),
					eq(routineApproval.status, "pending"),
					gt(routineApproval.createdAt, new Date(Date.now() - APPROVAL_TTL_MS)),
				),
			)
			.orderBy(desc(routineApproval.createdAt)),
	]);
	const by = Object.fromEntries(stats.map((s) => [s.status, s.n]));
	return c.json(
		{
			routine: { ...r, userId: undefined },
			stats: {
				runs: stats.reduce((t, s) => t + s.n, 0),
				ok: by.ok ?? 0,
				failed: by.failed ?? 0,
				needsYou: approvals.length,
			},
			runs,
			approvals,
		},
		200,
	);
});

import {
	APPROVAL_TTL_MS,
	routine,
	routineApproval,
} from "@repo/shared/routines";
import { and, desc, eq, gt, sql } from "drizzle-orm";
import { Hono } from "hono";
import type { Env } from "./auth";
import { db } from "./db";

// Every routine draft waiting on the user, newest first: the "Needs you" inbox and the
// agent's chat show them, so nobody has to open each routine to find one.
export const routineInbox = new Hono<Env>().get("/approvals", async (c) => {
	const userId = c.get("user").id;
	const approvals = await db
		.select({
			id: routineApproval.id,
			runId: routineApproval.runId,
			routineId: routineApproval.routineId,
			routineName: routine.name,
			agentId: routine.agentId,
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
		.innerJoin(routine, eq(routine.id, routineApproval.routineId))
		.where(
			and(
				eq(routineApproval.userId, userId),
				eq(routineApproval.status, "pending"),
				gt(routineApproval.createdAt, new Date(Date.now() - APPROVAL_TTL_MS)),
			),
		)
		.orderBy(desc(routineApproval.createdAt))
		.limit(50);
	return c.json({ approvals }, 200);
});

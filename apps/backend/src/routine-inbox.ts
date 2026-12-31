import { routine, routineApproval } from "@repo/shared/routines";
import { desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import type { Env } from "./auth";
import { db } from "./db";
import { asDraft, draftColumns, waiting } from "./routine-drafts";

// Every routine draft waiting on the user, newest first: the "Needs you" inbox and the
// agent's chat show them, so nobody has to open each routine to find one.
export const routineInbox = new Hono<Env>().get("/approvals", async (c) => {
	const userId = c.get("user").id;
	const rows = await db
		.select({
			...draftColumns,
			routineId: routineApproval.routineId,
			routineName: routine.name,
			agentId: routine.agentId,
		})
		.from(routineApproval)
		.innerJoin(routine, eq(routine.id, routineApproval.routineId))
		.where(waiting(userId))
		.orderBy(desc(routineApproval.createdAt))
		.limit(50);
	return c.json({ approvals: rows.map(asDraft(userId)) }, 200);
});

import { zValidator } from "@hono/zod-validator";
import { overLimit } from "@repo/shared/rate-limit";
import {
	capRefusal,
	ownAgent,
	routineCapError,
} from "@repo/shared/routine-queries";
import { nextRun } from "@repo/shared/routine-time";
import { routine, routineRun } from "@repo/shared/routines";
import { chat } from "@repo/shared/schema";
import { and, desc, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import { type Env, requireUser } from "./auth";
import { statusSql } from "./chat-events";
import { db } from "./db";
import { uuidParam as id } from "./params";
import { routineApprovals } from "./routine-approvals";
import { routineChart } from "./routine-chart";
import { routineDetail } from "./routine-detail";
import { routineEdit } from "./routine-edit";
import { fields } from "./routine-fields";
import { routineInbox } from "./routine-inbox";
import { fillTriggerApps } from "./routine-trigger-sync";

export const routines = new Hono<Env>()
	.use(requireUser)
	.get("/", async (c) => {
		const userId = c.get("user").id;
		const list = () =>
			db
				.select({
					id: routine.id,
					name: routine.name,
					enabled: routine.enabled,
					// For the sidebar's "Daily · 9:00 AM" line; "" startAt = started by an event.
					startAt: routine.startAt,
					repeat: routine.repeat,
					agentId: routine.agentId,
					// Table-qualified on purpose: a bare "id" here would mean the subquery's own a.id.
					needs: sql<number>`(select count(*)::int from user_routine_approval a where a.routine_id = "user_routine"."id" and a.status = 'pending')`,
					lastRun: sql<
						string | null
					>`(select max(r.started_at) from user_routine_run r where r.routine_id = "user_routine"."id")`,
					// Event routines: the watched app, for its logo (trigger module).
					app: sql<
						string | null
					>`(select t.app from user_routine_trigger t where t.routine_id = "user_routine"."id")`,
				})
				.from(routine)
				.where(eq(routine.userId, userId))
				.orderBy(desc(routine.createdAt));
		let rows = await list();
		// Older event routines lack the app: fill it once, then list again.
		if (
			rows.some((r) => !r.startAt && !r.app) &&
			(await fillTriggerApps(userId))
		)
			rows = await list();
		return c.json({ routines: rows }, 200);
	})
	// One agent's latest runs: shown in its chat and its Routines tab.
	.get("/agent/:id/runs", id, async (c) => {
		const userId = c.get("user").id;
		const agentId = c.req.valid("param").id;
		const runs = await db
			.select({
				id: routineRun.id,
				routineId: routineRun.routineId,
				routine: routine.name,
				chatId: routineRun.chatId,
				trigger: routineRun.trigger,
				status: routineRun.status,
				startedAt: routineRun.startedAt,
				endedAt: routineRun.endedAt,
				// The run's last reply, as shown in the agent's chat.
				reply: statusSql(chat.eveSessionId, 1500),
				// What the run was sent (instructions, plus the event's data), and its steps' labels.
				input: sql<
					string | null
				>`(select left(e.data->'parts'->0->>'text', 2000) from agent_event e where e.session_id = "chat"."eve_session_id" and e.type = 'delivery.consumed' order by e.line, e.index limit 1)`,
				steps: sql<
					string[] | null
				>`(select array_agg(x.l) from (select e.data->>'label' l from agent_event e where e.session_id = "chat"."eve_session_id" and e.type = 'call.settled' and e.data->>'label' is not null order by e.line, e.index limit 30) x)`,
				needs: sql<number>`(select count(*)::int from user_routine_approval a where a.run_id = "user_routine_run"."id" and a.status = 'pending')`,
			})
			.from(routineRun)
			.innerJoin(routine, eq(routine.id, routineRun.routineId))
			.leftJoin(chat, eq(chat.id, routineRun.chatId))
			.where(and(eq(routine.agentId, agentId), eq(routineRun.userId, userId)))
			.orderBy(desc(routineRun.startedAt))
			.limit(50);
		return c.json({ runs }, 200);
	})
	.post("/", zValidator("json", fields), async (c) => {
		const userId = c.get("user").id;
		const body = c.req.valid("json");
		if (!(await ownAgent(db, userId, body.agentId)))
			return c.json({ error: "Not found" }, 404);
		if (await overLimit(db, `routine-create:${userId}`, 20, 3_600_000))
			return c.json({ error: "Too many new routines. Try again later." }, 429);
		const full = await routineCapError(db, userId, body.agentId);
		if (full) return c.json({ error: full }, 409);
		const row = await db
			.insert(routine)
			.values({
				id: crypto.randomUUID(),
				userId,
				...body,
				nextRunAt: nextRun(body, new Date()),
			})
			.returning({ id: routine.id })
			.then(
				([r]) => r,
				(e: unknown) => capRefusal(e) ?? Promise.reject(e),
			);
		if (typeof row === "string") return c.json({ error: row }, 409);
		return c.json({ id: row.id }, 201);
	})
	.route("/", routineInbox) // before routineDetail's "/:id"
	.route("/", routineChart)
	.route("/", routineDetail)
	.route("/", routineEdit)
	.route("/", routineApprovals);

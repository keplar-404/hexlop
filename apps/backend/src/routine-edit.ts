import { zValidator } from "@hono/zod-validator";
import { wipeRuns } from "@repo/shared/chat-wipe";
import { overLimit } from "@repo/shared/rate-limit";
import {
	capRefusal,
	createRun,
	ownAgent,
	routineCapError,
} from "@repo/shared/routine-queries";
import { nextRun } from "@repo/shared/routine-time";
import { routine, routineRun } from "@repo/shared/routines";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import type { Env } from "./auth";
import { endSession, inTx } from "./chat-delete";
import { db } from "./db";
import { uuidParam as id } from "./params";
import { fields } from "./routine-fields";
import { dropRoutineTrigger } from "./routine-trigger-sync";
import { mine } from "./routines-lib";

export const routineEdit = new Hono<Env>()
	// Steps and the no-approval list are written only by the agent.
	.patch(
		"/:id",
		id,
		zValidator(
			"json",
			fields
				.extend({
					enabled: z.boolean(),
					// The user can only clear the agent's notes ("Reset"), never write them.
					steps: z.literal(""),
					autoOk: z.literal(""),
				})
				.partial(),
		),
		async (c) => {
			const userId = c.get("user").id;
			const rid = c.req.valid("param").id;
			const patch = c.req.valid("json");
			const [r] = await db.select().from(routine).where(mine(userId, rid));
			if (!r) return c.json({ error: "Not found" }, 404);
			if (patch.agentId && patch.agentId !== r.agentId) {
				if (!(await ownAgent(db, userId, patch.agentId)))
					return c.json({ error: "Not found" }, 404);
				const full = await routineCapError(db, userId, patch.agentId);
				if (full) return c.json({ error: full }, 409);
			}
			const next = { ...r, ...patch };
			const row = await db
				.update(routine)
				.set({
					...patch,
					nextRunAt: next.enabled ? nextRun(next, new Date()) : null,
				})
				.where(mine(userId, rid))
				.returning({ id: routine.id, nextRunAt: routine.nextRunAt })
				.then(
					([r]) => r,
					(e: unknown) => capRefusal(e) ?? Promise.reject(e),
				);
			if (typeof row === "string") return c.json({ error: row }, 409);
			return c.json(row, 200);
		},
	)
	// Paused first, so the schedule can't start a run meanwhile.
	.delete("/:id", id, async (c) => {
		const userId = c.get("user").id;
		const rid = c.req.valid("param").id;
		const [r] = await db
			.update(routine)
			.set({ enabled: false, nextRunAt: null })
			.where(mine(userId, rid))
			.returning({ id: routine.id });
		if (!r) return c.json({ error: "Not found" }, 404);
		await dropRoutineTrigger(rid); // trigger module
		const chatIds = await wipeRuns(db, userId, eq(routineRun.routineId, rid), {
			end: endSession(c, "Routine deleted by user"),
			atomic: inTx,
		});
		await db.delete(routine).where(mine(userId, rid));
		return c.json({ ok: true, chatIds }, 200);
	})
	// The browser then starts the session and PATCHes its id.
	.post("/:id/runs", id, async (c) => {
		const userId = c.get("user").id;
		if (await overLimit(db, `routine-test:${userId}`, 10, 60 * 60_000))
			return c.json({ error: "Too many test runs. Try again later." }, 429);
		const [r] = await db
			.select()
			.from(routine)
			.where(mine(userId, c.req.valid("param").id));
		if (!r) return c.json({ error: "Not found" }, 404);
		return c.json(await createRun(db, r, "test"), 201);
	});

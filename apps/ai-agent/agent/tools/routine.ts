import {
	capRefusal,
	nextRun,
	REPEATS,
	routine,
	validStart,
	validTimezone,
} from "@repo/shared/routines";
import { and, eq } from "drizzle-orm";
import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { appUserId, db } from "../lib/db";
import { notInPlan } from "../lib/mode";
import { newRoutineOwner, routineRunOf } from "../lib/routine";
import { startRun } from "../lib/start-run";

const tool = defineTool({
	description:
		"Create a routine for yourself: a job you run on a schedule as this chat's agent. Each run's result shows in this chat, and the user finds every run in the right panel's Routines tab. `create` needs name, instructions (what to do each run, written for yourself), startAt (YYYY-MM-DDTHH:mm in the user's time), repeat and timezone (IANA, e.g. Asia/Dhaka). `run_test` starts one run now (needs routineId). Confirm the time and repeat with the user first. For a routine that should run when something happens in an app (a new email, a new row...), use create_event_routine instead.",
	inputSchema: z.object({
		action: z.enum(["create", "run_test"]),
		name: z.string().trim().min(1).max(60).optional(),
		instructions: z.string().trim().min(1).max(4000).optional(),
		startAt: z.string().refine(validStart, "YYYY-MM-DDTHH:mm").optional(),
		repeat: z.enum(REPEATS).optional(),
		timezone: z
			.string()
			.max(64)
			.refine(validTimezone, "IANA timezone")
			.optional(),
		routineId: z.string().uuid().optional(),
	}),
	label: {
		start: ({ action, name }) =>
			action === "create" ? `Create routine ${name ?? ""}` : "Start a test run",
	},
	async execute(input, ctx) {
		const userId = appUserId(ctx.session.auth.current);
		if (!userId) return { error: "Sign in to use routines." };
		if (input.action === "create") {
			const { name, instructions, startAt, repeat, timezone } = input;
			if (!name || !instructions || !startAt || !repeat || !timezone)
				return {
					error:
						"create needs name, instructions, startAt, repeat and timezone",
				};
			const owner = await newRoutineOwner(ctx.session.auth.current);
			if ("error" in owner) return owner;
			const timing = { startAt, repeat, timezone };
			const row = await db()
				.insert(routine)
				.values({
					id: crypto.randomUUID(),
					userId,
					name,
					instructions,
					agentId: owner.agentId,
					...timing,
					nextRunAt: nextRun(timing, new Date()),
				})
				.returning({ id: routine.id, nextRunAt: routine.nextRunAt })
				.then(
					([r]) => r,
					(e: unknown) => capRefusal(e) ?? Promise.reject(e),
				);
			if (typeof row === "string") return { error: row };
			return {
				created: true,
				routineId: row.id,
				nextRunAt: row.nextRunAt,
				page: `/dashboard/routines/${row.id}`,
			};
		}
		if (!input.routineId) return { error: "run_test needs routineId" };
		const [r] = await db()
			.select()
			.from(routine)
			.where(and(eq(routine.id, input.routineId), eq(routine.userId, userId)));
		if (!r) return { error: "No such routine." };
		const run = await startRun(ctx.to, r, "agent");
		return {
			started: true,
			page: `/dashboard/routines/${r.id}/runs/${run.chatId}`,
		};
	},
});

// Hidden in routine runs and Plan mode; shares the routine tools' memo key.
export default defineDynamic(async (ctx) => {
	if (ctx.session.parent || !notInPlan(tool)(ctx)) return null;
	if (!ctx.turn) return tool;
	const run = await ctx.memo(`routine:${ctx.turn.id}`, () =>
		routineRunOf(ctx.session),
	);
	return run ? null : tool;
});

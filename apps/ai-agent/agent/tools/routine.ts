import { routinePath, runPath } from "@repo/shared/paths";
import { rowOrRefusal } from "@repo/shared/routine-queries";
import {
	nextRun,
	TIME,
	validStart,
	validTimezone,
} from "@repo/shared/routine-time";
import { MAX_MORE_TIMES, REPEATS, routine } from "@repo/shared/routines";
import { and, eq } from "drizzle-orm";
import { defineTool } from "eve/tools";
import { z } from "zod";
import { appUserId, db } from "../lib/db";
import { newRoutineOwner } from "../lib/routine";
import { outsideRuns } from "../lib/routine-tools";
import { startRun } from "../lib/start-run";

const tool = defineTool({
	description:
		"Create a routine for yourself: a job you run on a schedule as this chat's agent. Each run's result shows in this chat, and the user finds every run in the right panel's Routines tab. `create` needs name, instructions (what to do each run, written for yourself), startAt (YYYY-MM-DDTHH:mm in the user's time), repeat and timezone (IANA, e.g. Asia/Dhaka). For several days a week use repeat `weekly` with `days`; for several times a day add `times` (each run costs credits: no more often than the job needs). `run_test` starts one run now (needs routineId). `list` shows this chat's routines (in a group chat: the group's, shared by every member). `pause` and `resume` turn one off or on (needs routineId). Confirm the time and repeat with the user first. For a routine that should run when something happens in an app (a new email, a new row...), use create_event_routine instead.",
	inputSchema: z.object({
		action: z.enum(["create", "run_test", "list", "pause", "resume"]),
		name: z.string().trim().min(1).max(60).optional(),
		instructions: z.string().trim().min(1).max(4000).optional(),
		startAt: z.string().refine(validStart, "YYYY-MM-DDTHH:mm").optional(),
		repeat: z.enum(REPEATS).optional(),
		days: z
			.array(z.int().min(0).max(6))
			.max(7)
			.optional()
			.describe("Weekly only: its weekdays, 0 is Sunday"),
		times: z
			.array(z.string().regex(TIME))
			.max(MAX_MORE_TIMES)
			.optional()
			.describe("More times of the day (HH:mm), beside startAt's"),
		timezone: z
			.string()
			.max(64)
			.refine(validTimezone, "IANA timezone")
			.optional(),
		routineId: z.string().uuid().optional(),
	}),
	label: {
		start: ({ action, name }) =>
			action === "create"
				? `Create routine ${name ?? ""}`
				: action === "run_test"
					? "Start a test run"
					: action === "list"
						? "List routines"
						: action === "pause"
							? "Pause a routine"
							: "Resume a routine",
	},
	async execute(input, ctx) {
		const userId = appUserId(ctx.session.auth.current);
		if (!userId) return { error: "Sign in to use routines." };
		if (input.action === "create") {
			const { name, instructions, startAt, repeat, timezone, days, times } =
				input;
			if (!name || !instructions || !startAt || !repeat || !timezone)
				return {
					error:
						"create needs name, instructions, startAt, repeat and timezone",
				};
			const owner = await newRoutineOwner(ctx.session.auth.current);
			if ("error" in owner) return owner;
			const timing = { startAt, repeat, timezone, days, times };
			const row = await rowOrRefusal(
				db()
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
					.returning({ id: routine.id, nextRunAt: routine.nextRunAt }),
			);
			if (typeof row === "string") return { error: row };
			return {
				created: true,
				routineId: row.id,
				// A Date isn't JSON: eve rejects the whole result (the routine is saved anyway).
				nextRunAt: row.nextRunAt?.toISOString() ?? null,
				page: routinePath(row.id),
			};
		}
		// Only this chat's own routines (a group's in a group chat): never another agent's.
		const chatId = ctx.session.auth.current?.attributes.chat;
		if (typeof chatId !== "string")
			return { error: "Routines can be managed only from an agent's chat." };
		const mineHere = and(
			eq(routine.userId, userId),
			eq(routine.agentId, chatId),
		);
		if (input.action === "list") {
			const rows = await db()
				.select({
					routineId: routine.id,
					name: routine.name,
					startAt: routine.startAt,
					repeat: routine.repeat,
					days: routine.days,
					times: routine.times,
					timezone: routine.timezone,
					enabled: routine.enabled,
				})
				.from(routine)
				.where(mineHere)
				.limit(20);
			return { routines: rows };
		}
		if (!input.routineId) return { error: `${input.action} needs routineId` };
		if (input.action === "pause" || input.action === "resume") {
			const on = input.action === "resume";
			const [r] = await db()
				.select()
				.from(routine)
				.where(and(mineHere, eq(routine.id, input.routineId)));
			if (!r) return { error: "No such routine in this chat." };
			await db()
				.update(routine)
				.set({
					enabled: on,
					// Same as the web app's pause/resume (backend PATCH).
					nextRunAt: on ? nextRun(r, new Date()) : null,
				})
				.where(and(mineHere, eq(routine.id, r.id)));
			return { routineId: r.id, enabled: on };
		}
		const [r] = await db()
			.select()
			.from(routine)
			.where(and(eq(routine.id, input.routineId), eq(routine.userId, userId)));
		if (!r) return { error: "No such routine." };
		const run = await startRun(ctx.to, r, "agent");
		return {
			started: true,
			page: runPath(r.id, run.chatId),
		};
	},
});

// Hidden in routine runs and Plan mode; shares the routine tools' memo key.
export default outsideRuns(tool);

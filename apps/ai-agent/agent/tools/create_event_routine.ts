// Trigger module: an agent makes event routines for itself. Same steps as apps/backend/src/routine-triggers.ts POST.

import { validTimezone } from "@repo/shared/routine-time";
import { routineTrigger, triggerApp } from "@repo/shared/routine-triggers";
import { routine } from "@repo/shared/routines";
import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { appUserId, httpDb } from "../lib/db";
import { notInPlan } from "../lib/mode";
import { newRoutineOwner, routineRunOf } from "../lib/routine";

const tool = defineTool({
	description:
		"Create a routine that runs when an event happens in one of the user's connected apps (e.g. a new Gmail email), instead of on a clock. First call with only `app` (toolkit slug, e.g. gmail) to list its events and their config fields; then call again with name, instructions (what to do each run, written for yourself; the event's data is given to the run), timezone, slug and config. Confirm with the user first. Runs started by events can't use the computer, browser or helpers.",
	inputSchema: z.object({
		app: z.string().regex(/^[a-z0-9_-]{1,60}$/),
		slug: z
			.string()
			.regex(/^[A-Z0-9_]{3,120}$/)
			.optional(),
		config: z.record(z.string().max(60), z.unknown()).optional(),
		name: z.string().trim().min(1).max(60).optional(),
		instructions: z.string().trim().min(1).max(4000).optional(),
		timezone: z
			.string()
			.max(64)
			.refine(validTimezone, "IANA timezone")
			.optional(),
	}),
	label: {
		start: ({ app, slug }) =>
			slug ? `Create event routine ${slug}` : `List ${app ?? ""} events`,
	},
	async execute({ app, slug, config = {}, name, instructions, timezone }, ctx) {
		const userId = appUserId(ctx.session.auth.current);
		if (!userId) return { error: "Sign in to use routines." };
		const { Composio } = await import("@composio/core");
		const composio = new Composio();
		if (!slug) {
			const res = await composio.triggers.listTypes({
				toolkits: [app],
				limit: 100,
			});
			return {
				events: res.items.map((t) => ({
					slug: t.slug,
					name: t.name,
					config: t.config,
				})),
			};
		}
		if (!name || !instructions || !timezone)
			return { error: "Creating needs name, instructions and timezone." };
		if (JSON.stringify(config).length > 4000)
			return { error: "config is too big." };
		const owner = await newRoutineOwner(ctx.session.auth.current);
		if ("error" in owner) return owner;
		// Composio checks the config and the app connection; its message says what's wrong.
		const made = await composio.triggers
			.create(userId, slug, { triggerConfig: config })
			.catch((e: Error) => e);
		if (made instanceof Error) return { error: made.message.slice(0, 300) };
		const id = crypto.randomUUID();
		// Empty startAt: the scheduler never picks it, only events start it.
		// neon-http has no transaction(); batch() is one atomic request.
		const saved = await httpDb()
			.batch([
				httpDb().insert(routine).values({
					id,
					userId,
					name,
					instructions,
					timezone,
					agentId: owner.agentId,
					startAt: "",
					repeat: "once",
				}),
				httpDb()
					.insert(routineTrigger)
					.values({
						routineId: id,
						triggerId: made.triggerId,
						app: triggerApp(slug),
					}),
			])
			.then(
				() => true,
				() => false,
			);
		if (!saved)
			return {
				error: "A routine already watches this event with these settings.",
			};
		return { created: true, routineId: id, page: `/dashboard/routines/${id}` };
	},
});

// Any agent's own chat; hidden in helpers, routine runs and Plan mode (shares the routine memo key).
export default defineDynamic(async (ctx) => {
	if (ctx.session.parent || !notInPlan(tool)(ctx)) return null;
	if (!ctx.turn) return tool;
	const run = await ctx.memo(`routine:${ctx.turn.id}`, () =>
		routineRunOf(ctx.session),
	);
	return run ? null : tool;
});

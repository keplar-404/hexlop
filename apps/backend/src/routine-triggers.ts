// Module: routines started by a Composio trigger (events arrive in apps/ai-agent/agent/channels/routine-events.ts).
import { zValidator } from "@hono/zod-validator";
import { overLimit, overLimitInMemory } from "@repo/shared/rate-limit";
import {
	capRefusal,
	ownAgent,
	routineCapError,
} from "@repo/shared/routine-queries";
import { routineTrigger, triggerApp } from "@repo/shared/routine-triggers";
import { routine } from "@repo/shared/routines";
import { and, eq, isNull } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { type Env, requireUser } from "./auth";
import { db } from "./db";
import { cached, composio, DAY, store } from "./me";
import { fields } from "./routine-fields";

type Types = { slug: string; name: string; config: unknown }[];

// Called before a routine is deleted; its row goes with the routine (cascade).
export async function dropRoutineTrigger(routineId: string) {
	const [t] = await db
		.select()
		.from(routineTrigger)
		.where(eq(routineTrigger.routineId, routineId));
	if (t)
		await composio()
			.triggers.delete(t.triggerId)
			.catch((e) => console.error("trigger not deleted", t.triggerId, e));
}

// Rows made before 0026 have no app: one Composio call reads their trigger names, saved for good.
export async function fillTriggerApps(userId: string) {
	const rows = await db
		.select({ triggerId: routineTrigger.triggerId })
		.from(routineTrigger)
		.innerJoin(routine, eq(routine.id, routineTrigger.routineId))
		.where(and(eq(routine.userId, userId), isNull(routineTrigger.app)));
	if (!rows.length) return false;
	const found = await composio()
		.triggers.listActive({ triggerIds: rows.map((r) => r.triggerId) })
		.catch(() => null);
	if (!found) return false;
	const names = new Map(found.items.map((t) => [t.id, t.triggerName]));
	// A trigger Composio no longer has gets "" (no logo), so it isn't asked about again.
	await Promise.all(
		rows.map((r) => {
			const name = names.get(r.triggerId);
			return db
				.update(routineTrigger)
				.set({ app: name ? triggerApp(name) : "" })
				.where(eq(routineTrigger.triggerId, r.triggerId));
		}),
	);
	return true;
}

export const routineTriggers = new Hono<Env>()
	.use(requireUser)
	// One Composio call per app per day, shared by all users (app_cache).
	.get(
		"/types",
		zValidator(
			"query",
			z.object({ app: z.string().regex(/^[a-z0-9_-]{1,60}$/) }),
		),
		async (c) => {
			if (overLimitInMemory(`trigger-types:${c.get("user").id}`, 30, 60_000))
				return c.json({ error: "Too many requests" }, 429);
			const { app } = c.req.valid("query");
			const hit = await cached<Types>(`triggers:${app}`);
			if (hit && Date.now() - hit.updatedAt.getTime() <= DAY)
				return c.json({ types: hit.data }, 200);
			const res = await composio()
				.triggers.listTypes({ toolkits: [app], limit: 100 })
				.catch(() => null);
			if (!res)
				return c.json({ error: "Could not load this app's events." }, 502);
			const types: Types = res.items.map((t) => ({
				slug: t.slug,
				name: t.name,
				config: t.config ?? {},
			}));
			await store(`triggers:${app}`, types);
			return c.json({ types }, 200);
		},
	)
	.post(
		"/",
		zValidator(
			"json",
			fields.omit({ startAt: true, repeat: true }).extend({
				slug: z.string().regex(/^[A-Z0-9_]{3,120}$/),
				config: z
					.record(z.string().max(60), z.unknown())
					.refine((v) => JSON.stringify(v).length <= 4000),
			}),
		),
		async (c) => {
			const userId = c.get("user").id;
			const { slug, config, ...r } = c.req.valid("json");
			if (!(await ownAgent(db, userId, r.agentId)))
				return c.json({ error: "Not found" }, 404);
			if (await overLimit(db, `routine-create:${userId}`, 20, 3_600_000))
				return c.json(
					{ error: "Too many new routines. Try again later." },
					429,
				);
			const full = await routineCapError(db, userId, r.agentId);
			if (full) return c.json({ error: full }, 409);
			// Composio checks the settings and the connection; its message is the user's next step.
			const made = await composio()
				.triggers.create(userId, slug, { triggerConfig: config })
				.catch((e: Error) => e);
			if (made instanceof Error)
				return c.json({ error: made.message.slice(0, 300) }, 400);
			const id = crypto.randomUUID();
			// An empty startAt never matches the clock: only events start it.
			const saved = await db
				.transaction(async (tx) => {
					await tx
						.insert(routine)
						.values({ id, userId, ...r, startAt: "", repeat: "once" });
					await tx.insert(routineTrigger).values({
						routineId: id,
						triggerId: made.triggerId,
						app: triggerApp(slug),
					});
				})
				.then(
					() => true,
					(e: unknown) => capRefusal(e) ?? false,
				);
			// Refused by the cap: the trigger it just made would fire for nothing.
			if (typeof saved === "string")
				await composio()
					.triggers.delete(made.triggerId)
					.catch(() => {});
			if (saved !== true)
				return c.json(
					{
						error:
							saved ||
							"A routine already watches this event with these settings.",
					},
					409,
				);
			return c.json({ id }, 201);
		},
	);

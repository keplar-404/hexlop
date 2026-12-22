import { routineTrigger, triggerApp } from "@repo/shared/routine-triggers";
import { routine } from "@repo/shared/routines";
import { and, eq, isNull } from "drizzle-orm";
import { composio } from "./composio";
import { db } from "./db";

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

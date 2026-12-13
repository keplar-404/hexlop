// Module: routines started by a Composio trigger. To remove it, see docs/docs/features/routines-scheduling.md.
import { pgTable, text } from "drizzle-orm/pg-core";
import { routine } from "./routines";

export const routineTrigger = pgTable("user_routine_trigger", {
	routineId: text("routine_id")
		.primaryKey()
		.references(() => routine.id, { onDelete: "cascade" }),
	// Composio upserts: one trigger, one routine.
	triggerId: text("trigger_id").notNull().unique(),
	// The watched app's toolkit slug (gmail), for its logo; null on rows made before 0026.
	app: text("app"),
});

// Composio trigger slugs start with the toolkit: GMAIL_NEW_GMAIL_MESSAGE -> gmail.
export const triggerApp = (slug: string) => slug.split("_")[0].toLowerCase();

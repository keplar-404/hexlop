import { MAX_NOTES, routine } from "@repo/shared/routines";
import { and, eq } from "drizzle-orm";
import { defineTool } from "eve/tools";
import { z } from "zod";
import { db } from "./db";
import { forgetRoutineRun } from "./routine";
import { insideRuns } from "./routine-tools";

export const notesTool = (field: "steps" | "autoOk", description: string) =>
	insideRuns((found, sessionId) =>
		defineTool({
			description,
			inputSchema: z.object({ text: z.string().min(1).max(MAX_NOTES) }),
			async execute({ text }) {
				await db()
					.update(routine)
					.set({ [field]: text })
					.where(
						and(
							eq(routine.id, found.routine.id),
							eq(routine.userId, found.run.userId),
						),
					);
				forgetRoutineRun(sessionId);
				return { saved: true };
			},
		}),
	);

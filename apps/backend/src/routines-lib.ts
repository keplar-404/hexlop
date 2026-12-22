import { routine } from "@repo/shared/routines";
import { and, eq } from "drizzle-orm";

export const mine = (userId: string, routineId: string) =>
	and(eq(routine.id, routineId), eq(routine.userId, userId));

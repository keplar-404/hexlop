// The routine form's fields: shared by routines.ts and routine-triggers.ts (its own file, so the two
// don't import each other: a cycle that Vercel's per-file build runs in the wrong order).

import { validStart, validTimezone } from "@repo/shared/routine-time";
import { REPEATS } from "@repo/shared/routines";
import { z } from "zod";

const timing = {
	startAt: z.string().refine(validStart, "YYYY-MM-DDTHH:mm"),
	repeat: z.enum(REPEATS),
	timezone: z.string().max(64).refine(validTimezone, "IANA timezone"),
};
export const fields = z.object({
	name: z.string().trim().min(1).max(60),
	instructions: z.string().trim().min(1).max(4000),
	...timing,
	// The agent it belongs to; checked against the user's own chats (ownAgent).
	agentId: z.uuid(),
});

import { deleteRecords } from "@repo/shared/record-queries";
import { MAX_BATCH } from "@repo/shared/records";
import { defineDynamic, defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import { appUserId, db } from "../lib/db";
import { notInPlan } from "../lib/mode";

const tool = defineTool({
	description:
		"Delete business records for good, by the ids `records` gives, only when the user asks. The user must approve each call. For something finished or lost, change its status instead.",
	inputSchema: z.object({
		ids: z.array(z.uuid()).min(1).max(MAX_BATCH),
		names: z.string().min(1).max(500).describe("Their names, for the user"),
	}),
	label: { start: ({ names }) => `Delete from your records: ${names}` },
	approval: always(),
	async execute({ ids }, ctx) {
		const userId = appUserId(ctx.session.auth.current);
		if (!userId) return { error: "Sign in to use records." };
		return { deleted: await deleteRecords(db(), userId, ids) };
	},
});

export default defineDynamic(notInPlan(tool));

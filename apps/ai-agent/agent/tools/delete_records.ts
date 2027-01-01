import { deleteRecords } from "@repo/shared/record-queries";
import { MAX_BATCH } from "@repo/shared/records";
import { defineDynamic, defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import { appUserId, db } from "../lib/db";
import { notInPlan } from "../lib/mode";

const tool = defineTool({
	description:
		"Delete business records for good, by the id and name `records` gives, only when the user asks. The user must approve each call. For something finished or lost, change its status instead.",
	inputSchema: z.object({
		records: z
			.array(z.object({ id: z.uuid(), name: z.string().min(1).max(200) }))
			.min(1)
			.max(MAX_BATCH),
	}),
	label: {
		start: ({ records }) =>
			`Delete from your records: ${records.map((r) => r.name).join(", ")}`,
	},
	approval: always(),
	async execute({ records }, ctx) {
		const userId = appUserId(ctx.session.auth.current);
		if (!userId) return { error: "Sign in to use records." };
		const gone = await deleteRecords(db(), userId, records);
		const ids = new Set(gone.map((r) => r.id));
		const skipped = records.filter((r) => !ids.has(r.id)).map((r) => r.name);
		return {
			deleted: gone.length,
			...(skipped.length
				? { skipped, note: "`skipped`: no record has this id and name." }
				: {}),
		};
	},
});

export default defineDynamic(notInPlan(tool));

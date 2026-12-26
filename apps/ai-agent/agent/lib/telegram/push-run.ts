import { linksOfUser } from "@repo/shared/messengers";
import { routineApproval } from "@repo/shared/routines";
import { and, eq } from "drizzle-orm";
import { db } from "../db";
import type { Run } from "../routine";
import { sendText } from "./api";

// A finished routine on the user's phone: its report, then each draft with Approve and Cancel.
export async function pushRun(
	{ run, routine }: NonNullable<Run>,
	report: string,
	error: string | undefined,
) {
	const link = (await linksOfUser(db(), run.userId)).find(
		(l) => l.provider === "telegram",
	);
	if (!link) return;
	await sendText(
		link.externalId,
		`**${routine.name}**\n${error ? `This run failed: ${error}` : report || "Done."}`,
	);
	const drafts = await db()
		.select()
		.from(routineApproval)
		.where(
			and(
				eq(routineApproval.runId, run.id),
				eq(routineApproval.userId, run.userId),
				eq(routineApproval.status, "pending"),
			),
		);
	for (const d of drafts)
		await sendText(
			link.externalId,
			`**${d.title}**\n${d.summary}\n\n${d.preview}`,
			[
				[
					{ text: "Approve", callback_data: `d:a:${d.id}` },
					{ text: "Cancel", callback_data: `d:c:${d.id}` },
				],
			],
		);
}

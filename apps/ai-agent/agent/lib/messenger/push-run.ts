import { filesIn } from "@repo/shared/app-files";
import { nameOfKey } from "@repo/shared/files";
import { linksOfUser } from "@repo/shared/messengers";
import { runPath } from "@repo/shared/paths";
import { routineApproval } from "@repo/shared/routines";
import { storedFile } from "@repo/shared/stored-file";
import { and, eq } from "drizzle-orm";
import { db } from "../db";
import type { Run } from "../routine";
import { site } from "../site";
import type { Button, Outlet } from "./outlet";
import { outletOf } from "./outlets";

// A finished routine in every messenger the user linked: its report, then each draft with Approve and Cancel.
export async function pushRun(
	{ run, routine }: NonNullable<Run>,
	report: string,
	error: string | undefined,
) {
	const outs = (await linksOfUser(db(), run.userId)).map((l) => outletOf(l));
	if (!outs.length) return;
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
	const url = site(runPath(run.routineId, run.chatId));
	const open: Button[][] = url ? [[{ text: "Open the run", url }]] : [];
	const send = async (out: Outlet) => {
		await out.say(
			`**${routine.name}**\n${error ? `This run failed: ${error}` : report || "Done."}`,
		);
		for (const d of drafts) {
			// The draft still comes when its file can't be shown here: it is on the website.
			for (const key of filesIn(d.action?.arguments))
				await sendFile(out, key, url).catch((e) =>
					console.error("draft file not sent", run.id, e),
				);
			await out.say(`**${d.title}**\n${d.summary}\n\n${d.preview}`, [
				[
					{ text: "Approve", callback_data: `d:a:${d.id}` },
					{ text: "Cancel", callback_data: `d:c:${d.id}` },
				],
				...open,
			]);
		}
	};
	// One messenger that is down doesn't keep the report from the other.
	await Promise.all(
		outs.map((out) =>
			send(out).catch((e) => console.error("run not sent", run.id, e)),
		),
	);
}

async function sendFile(out: Outlet, key: string, page: string | null) {
	const file = await storedFile(key);
	if ("error" in file) throw new Error(file.error);
	await out.file({ ...file, key, name: nameOfKey(key) }, page);
}

// What happens when a step is over, or can't be done.
import { libraryFile } from "@repo/shared/library";
import type { Block } from "@repo/shared/library-split";
import { eq, sql } from "drizzle-orm";
import { db } from "../db";
import {
	addJobs,
	type File,
	type Job,
	markDone,
	payPages,
	setFile,
	stepOver,
} from "./work";

const FACTS_AT_ONCE = 6;

export const fail = (fileId: string, note: string) =>
	setFile(fileId, { status: "failed", note });

export const toIndex = (file: Pick<File, "id" | "userId">) =>
	addJobs(file, "index", [{ from: 0, count: 0 }]);

export async function afterRead(
	job: Job,
	file: Pick<File, "id" | "userId">,
	blocks: Block[],
	gaps: number[],
) {
	if (await markDone(job, blocks))
		await db
			.update(libraryFile)
			.set({
				pagesDone: sql`${libraryFile.pagesDone} + ${job.count}`,
				gaps: sql`${libraryFile.gaps} || ${`{${gaps.join(",")}}`}::integer[]`,
			})
			.where(eq(libraryFile.id, job.fileId));
	if (await stepOver(job.fileId, "read")) await toIndex(file);
}

// Searchable now. The graph comes after, so nobody waits for it.
export async function afterEmbed(
	file: Pick<File, "id" | "userId">,
	note?: string,
) {
	if (!(await stepOver(file.id, "embed"))) return;
	// Without a facts model nothing more will come, so nobody has to wait for it.
	const graphed = !process.env.MODAL_LLM_URL;
	await setFile(file.id, {
		status: "ready",
		graphed,
		...(note ? { note } : {}),
	});
	if (graphed) return;
	const [{ passages }] = (
		await db.execute<{ passages: number }>(
			sql`select count(*)::int as passages from library_passage where file_id = ${file.id}`,
		)
	).rows;
	await addJobs(
		file,
		"facts",
		Array.from({ length: Math.ceil(passages / FACTS_AT_ONCE) }, (_, i) => ({
			from: i * FACTS_AT_ONCE,
			count: FACTS_AT_ONCE,
		})),
	);
}

export async function afterFacts(fileId: string) {
	if (await stepOver(fileId, "facts")) await setFile(fileId, { graphed: true });
}

// Tried enough. One bad part must not take the whole file with it.
export async function giveUp(job: Job) {
	const file = { id: job.fileId, userId: job.userId };
	if (job.step === "read") {
		await payPages(job, 0, "");
		const pages = Array.from({ length: job.count }, (_, i) => job.from + i);
		return afterRead(job, file, [], pages);
	}
	await markDone(job);
	if (job.step === "embed")
		return afterEmbed(file, "Some parts are found by their exact words only.");
	if (job.step === "facts") return afterFacts(job.fileId);
	await fail(job.fileId, "Something went wrong while reading this file.");
}

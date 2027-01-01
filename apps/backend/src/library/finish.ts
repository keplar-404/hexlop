// What happens when a step is over, or can't be done.
import { libraryFile } from "@repo/shared/library";
import type { Block } from "@repo/shared/library-split";
import { eq, sql } from "drizzle-orm";
import {
	addJobs,
	type Conn,
	type File,
	type Job,
	markDone,
	setFile,
	stepOver,
} from "./work";

const FACTS_AT_ONCE = 6;

export const fail = (fileId: string, note: string, d?: Conn) =>
	setFile(fileId, { status: "failed", note }, d);

export const toIndex = (file: Pick<File, "id" | "userId">, d?: Conn) =>
	addJobs(file, "index", [{ from: 0, count: 0 }], d);

export const afterRead = (
	job: Job,
	file: Pick<File, "id" | "userId">,
	blocks: Block[],
	gaps: number[],
) =>
	markDone(
		job,
		async (tx) => {
			await tx
				.update(libraryFile)
				.set({
					// Pictures inside a text file can be more than its pages.
					pagesDone: sql`least(${libraryFile.pages}, ${libraryFile.pagesDone} + ${job.count})`,
					gaps: sql`${libraryFile.gaps} || ${`{${gaps.join(",")}}`}::integer[]`,
				})
				.where(eq(libraryFile.id, job.fileId));
			if (await stepOver(job.fileId, "read", tx)) await toIndex(file, tx);
		},
		blocks,
	);

// Searchable now. The graph comes after, so nobody waits for it.
export const afterEmbed = (
	job: Job,
	file: Pick<File, "id" | "userId">,
	note?: string,
) =>
	markDone(job, async (tx) => {
		if (!(await stepOver(file.id, "embed", tx))) return;
		await setFile(file.id, { status: "ready", ...(note ? { note } : {}) }, tx);
		const [{ passages }] = (
			await tx.execute<{ passages: number }>(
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
			tx,
		);
	});

export const afterFacts = (job: Job) =>
	markDone(job, async (tx) => {
		if (await stepOver(job.fileId, "facts", tx))
			await setFile(job.fileId, { graphed: true }, tx);
	});

// Tried enough. One bad part must not take the whole file with it.
export async function giveUp(job: Job) {
	const file = { id: job.fileId, userId: job.userId };
	if (job.step === "read") {
		// ponytail: for pictures inside an Office file these are their numbers, not their pages
		const pages = Array.from({ length: job.count }, (_, i) => job.from + i);
		return afterRead(job, file, [], pages);
	}
	if (job.step === "embed")
		return afterEmbed(
			job,
			file,
			"Some parts are found by their exact words only.",
		);
	if (job.step === "facts") return afterFacts(job);
	const note = "Something went wrong while reading this file.";
	await markDone(job, (tx) => fail(job.fileId, note, tx));
}

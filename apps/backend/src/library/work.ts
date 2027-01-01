// Small helpers every step uses: the job's shape, adding work, asking if a step is over.

import { type JobStep, libraryFile, libraryJob } from "@repo/shared/library";
import type { Block } from "@repo/shared/library-split";
import { and, eq } from "drizzle-orm";
import { db } from "../db";

export type Job = {
	id: string;
	fileId: string;
	userId: string;
	step: JobStep;
	from: number;
	count: number;
	tries: number;
};
export type File = typeof libraryFile.$inferSelect;
export type Step = (job: Job, file: File) => Promise<void>;
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type Conn = typeof db | Tx;

export const addJobs = async (
	file: Pick<File, "id" | "userId">,
	step: JobStep,
	parts: { from: number; count: number }[],
	d: Conn = db,
) => {
	for (let i = 0; i < parts.length; i += 500)
		await d
			.insert(libraryJob)
			.values(
				parts.slice(i, i + 500).map((p) => ({
					id: `${file.id}:${step}:${p.from}`,
					fileId: file.id,
					userId: file.userId,
					step,
					...p,
				})),
			)
			.onConflictDoNothing();
};

export const setFile = (id: string, change: Partial<File>, d: Conn = db) =>
	d.update(libraryFile).set(change).where(eq(libraryFile.id, id));

export const saveResult = (job: Pick<Job, "id">, result: Block[]) =>
	db.update(libraryJob).set({ result }).where(eq(libraryJob.id, job.id));

// Marks a piece done, saved together with what follows (`after`, once): should that fail or the server
// stop, the piece is still to do and is tried again. Done first, its file would wait for ever.
export const markDone = (
	job: Pick<Job, "id" | "fileId">,
	after?: (tx: Tx) => Promise<unknown>,
	result?: typeof libraryJob.$inferInsert.result,
) =>
	db.transaction(async (tx) => {
		// One at a time per file, so the last piece always sees that it is the last.
		await tx
			.select({ id: libraryFile.id })
			.from(libraryFile)
			.where(eq(libraryFile.id, job.fileId))
			.for("no key update");
		const done = await tx
			.update(libraryJob)
			.set({ status: "done", result })
			.where(and(eq(libraryJob.id, job.id), eq(libraryJob.status, "todo")))
			.returning({ id: libraryJob.id });
		if (done.length) await after?.(tx);
	});

export const stepOver = async (fileId: string, step: JobStep, d: Conn) =>
	!(
		await d
			.select({ id: libraryJob.id })
			.from(libraryJob)
			.where(
				and(
					eq(libraryJob.fileId, fileId),
					eq(libraryJob.step, step),
					eq(libraryJob.status, "todo"),
				),
			)
			.limit(1)
	).length;

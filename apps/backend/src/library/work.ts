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

export const addJobs = async (
	file: Pick<File, "id" | "userId">,
	step: JobStep,
	parts: { from: number; count: number }[],
) => {
	for (let i = 0; i < parts.length; i += 500)
		await db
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

export const setFile = (id: string, change: Partial<File>) =>
	db.update(libraryFile).set(change).where(eq(libraryFile.id, id));

export const saveResult = (job: Pick<Job, "id">, result: Block[]) =>
	db.update(libraryJob).set({ result }).where(eq(libraryJob.id, job.id));

// True for one caller only, so what follows happens once.
export const markDone = async (
	job: Pick<Job, "id">,
	result?: typeof libraryJob.$inferInsert.result,
) =>
	(
		await db
			.update(libraryJob)
			.set({ status: "done", result })
			.where(and(eq(libraryJob.id, job.id), eq(libraryJob.status, "todo")))
			.returning({ id: libraryJob.id })
	).length > 0;

export const stepOver = async (fileId: string, step: JobStep) =>
	!(
		await db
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

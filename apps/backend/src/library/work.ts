// Small helpers every step uses: the job's shape, adding work, asking if a step is over.

import { reserve, settle } from "@repo/shared/credit-holds";
import { type JobStep, libraryFile, libraryJob } from "@repo/shared/library";
import { and, eq } from "drizzle-orm";
import { db } from "../db";

export type Job = {
	id: string;
	fileId: string;
	userId: string;
	step: JobStep;
	from: number;
	count: number;
	callId: string | null;
	tries: number;
};
export type File = typeof libraryFile.$inferSelect;
// "wait": ask again in a moment. "busy": the model takes no more right now, which is not a failed try.
export type Step = (job: Job, file: File) => Promise<"wait" | "busy" | "over">;

// 1 credit = $0.0005 of cost at our 2x rate.
// ponytail: an estimate from the readers' published speed; set it from the first real bills.
const PAGE_CREDITS = 1;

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
export const setCall = (job: Job, callId: string) =>
	db.update(libraryJob).set({ callId }).where(eq(libraryJob.id, job.id));

// True for one caller only, so what follows happens once.
export const markDone = async (
	job: Job,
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

// Holds the credits for these pages before we pay for reading them. Not enough: the file waits.
export async function holdPages(job: Job, pages: number) {
	const want = pages * PAGE_CREDITS;
	if ((await reserve(db, job.userId, job.id, job.id, want)) >= want)
		return true;
	await payPages(job, 0, "");
	await db
		.update(libraryJob)
		.set({ status: "paused" })
		.where(eq(libraryJob.id, job.id));
	await setFile(job.fileId, {
		status: "paused",
		note: "You're out of credits. Add some, then press Continue.",
	});
	return false;
}
// The job's id is the charge's key: the same pages are never paid twice.
export const payPages = (job: Job, pages: number, name: string) =>
	settle(
		db,
		job.userId,
		job.id,
		job.id,
		pages * PAGE_CREDITS,
		"media",
		`Library · ${name}`.slice(0, 200),
	);

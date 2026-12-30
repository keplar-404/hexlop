// The library's to-do list, kept in Neon: nothing is lost when a server restarts, and two servers never
// take the same piece. The loop runs only while there is work, so an idle database can sleep.

import { rowsOf } from "@repo/shared/db";
import { libraryFile, libraryJob } from "@repo/shared/library";
import { and, eq, sql } from "drizzle-orm";
import { db } from "../db";
import { giveUp } from "./finish";
import { runStep } from "./steps";
import type { Job } from "./work";

const AT_ONCE = 20;
const MAX_TRIES = 4;

// Takes due pieces and hides them from everyone else for 2 minutes.
const claim = async () =>
	rowsOf<Job>(
		await db.execute(sql`
			update library_job set run_at = now() + interval '2 minutes'
			where id in (
				select id from library_job where status = 'todo' and run_at <= now()
				order by run_at limit ${AT_ONCE} for update skip locked)
			returning id, file_id as "fileId", user_id as "userId", step, from_n as "from", count, call_id as "callId", tries`),
	);

const later = (job: Job, seconds: number, change: Partial<Job> = {}) =>
	db
		.update(libraryJob)
		.set({ ...change, runAt: sql`now() + make_interval(secs => ${seconds})` })
		.where(and(eq(libraryJob.id, job.id), eq(libraryJob.status, "todo")));

async function runOne(job: Job) {
	try {
		const end = await runStep(job);
		if (end !== "over") await later(job, end === "busy" ? 60 : 3);
	} catch (e) {
		const tries = job.tries + 1;
		console.error("library step failed", job.id, tries, e);
		// A new try starts the work again: the old call may be what is broken.
		if (tries < MAX_TRIES)
			return void (await later(job, 5 * 2 ** tries, { tries, callId: null }));
		await giveUp(job);
	}
}

let running = false;
export async function wakeQueue() {
	if (running) return;
	running = true;
	try {
		for (;;) {
			const jobs = await claim();
			await Promise.all(
				jobs.map((j) =>
					runOne(j).catch((e) => console.error("library job", j.id, e)),
				),
			);
			if (jobs.length === AT_ONCE) continue;
			const [left] = await db
				.select({ id: libraryJob.id })
				.from(libraryJob)
				.where(eq(libraryJob.status, "todo"))
				.limit(1);
			if (!left) break;
			await new Promise((r) => setTimeout(r, 1_500));
		}
	} catch (e) {
		console.error("library queue stopped", e);
		setTimeout(() => void wakeQueue(), 30_000);
	} finally {
		running = false;
	}
}

// Work that waited for credits goes on.
export async function resume(userId: string) {
	await db
		.update(libraryJob)
		.set({ status: "todo", runAt: sql`now()` })
		.where(and(eq(libraryJob.userId, userId), eq(libraryJob.status, "paused")));
	await db
		.update(libraryFile)
		.set({ status: "working", note: null })
		.where(
			and(eq(libraryFile.userId, userId), eq(libraryFile.status, "paused")),
		);
	void wakeQueue();
}

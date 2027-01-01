// The library's to-do list, kept in Neon: nothing is lost when a server restarts, and two servers never
// take the same piece. The loop runs only while there is work, so an idle database can sleep.

import { rowsOf } from "@repo/shared/db";
import { libraryJob } from "@repo/shared/library";
import { and, eq, sql } from "drizzle-orm";
import { db } from "../db";
import { giveUp } from "./finish";
import { runStep } from "./steps";
import type { Job } from "./work";

const AT_ONCE = 20;
const MAX_TRIES = 4;

// Takes due pieces and hides them from everyone else for 15 minutes: longer than the slowest one takes.
// The first pages of every file go before the later ones of any: a big file holds up no small one.
const claim = async (count: number) =>
	rowsOf<Job>(
		await db.execute(sql`
			update library_job set run_at = now() + interval '15 minutes'
			where id in (
				select id from library_job where status = 'todo' and run_at <= now()
				order by step <> 'open', from_n, run_at limit ${count} for update skip locked)
			returning id, file_id as "fileId", user_id as "userId", step, from_n as "from", count, tries`),
	);

const later = (job: Job, seconds: number, tries = job.tries) =>
	db
		.update(libraryJob)
		.set({ tries, runAt: sql`now() + make_interval(secs => ${seconds})` })
		.where(and(eq(libraryJob.id, job.id), eq(libraryJob.status, "todo")));

async function runOne(job: Job) {
	try {
		const again = await runStep(job);
		if (again) await later(job, again);
	} catch (e) {
		const tries = job.tries + 1;
		console.error("library step failed", job.id, tries, e);
		if (tries < MAX_TRIES) await later(job, 5 * 2 ** tries, tries);
		else await giveUp(job);
	}
}

const isWorkLeft = async () =>
	(
		await db
			.select({ id: libraryJob.id })
			.from(libraryJob)
			.where(eq(libraryJob.status, "todo"))
			.limit(1)
	).length > 0;

const working = new Set<Promise<void>>();
let awake = false;
// Fills every free place as soon as there is one, so a slow file holds up nobody else's.
export async function wakeQueue() {
	if (awake) return;
	awake = true;
	try {
		for (;;) {
			const free = AT_ONCE - working.size;
			const jobs = free > 0 ? await claim(free) : [];
			for (const j of jobs) {
				const work = runOne(j)
					.catch((e) => console.error("library job", j.id, e))
					.finally(() => working.delete(work));
				working.add(work);
			}
			if (!working.size && !(await isWorkLeft())) break;
			await Promise.race([
				...working,
				new Promise((r) => setTimeout(r, 1_500)),
			]);
		}
	} catch (e) {
		console.error("library queue stopped", e);
		setTimeout(() => void wakeQueue(), 30_000);
	} finally {
		awake = false;
	}
}

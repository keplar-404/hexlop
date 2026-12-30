// shortcut: runs start up to 15 min after their time. "*/5" would keep Neon awake all day (it sleeps
// after 5 idle minutes): switch when users keep it awake anyway.

import { nextRun } from "@repo/shared/routine-time";
import { routine } from "@repo/shared/routines";
import { and, eq, isNotNull, isNull, lte } from "drizzle-orm";
import { defineSchedule } from "eve/schedules";
import { db } from "../lib/db";
import { persistently } from "../lib/persistently";
import { NotCreated, startRun } from "../lib/start-run";

// Most runs one tick starts: 200 every 15 min is 19,200 a day. The rest wait for the next tick.
const BATCH = 200;
const AT_ONCE = 20;

export default defineSchedule({
	cron: "*/15 * * * *",
	timezone: "UTC",
	async run({ to, waitUntil }) {
		const now = new Date();
		const due = await db()
			.select()
			.from(routine)
			.where(
				and(
					eq(routine.enabled, true),
					isNotNull(routine.nextRunAt),
					lte(routine.nextRunAt, now),
				),
			)
			// Longest overdue first, so a full batch never starves anyone.
			.orderBy(routine.nextRunAt)
			.limit(BATCH);
		const start = async (r: (typeof due)[number]) => {
			// Claim only while still due, so overlapping dispatchers start it once.
			const next = nextRun(r, now);
			const [claimed] = await db()
				.update(routine)
				.set({ nextRunAt: next })
				.where(and(eq(routine.id, r.id), lte(routine.nextRunAt, now)))
				.returning({ id: routine.id });
			if (!claimed) return;
			// Awaited, so AT_ONCE holds. It ends when the run has started, not when it is done.
			const started = startRun(to, r, "schedule").catch(async (e) => {
				console.error("routine run failed to start", r.id, e);
				if (!(e instanceof NotCreated)) return;
				// Due again at the next tick, unless the user changed or paused it meanwhile.
				await persistently(`routine time not restored ${r.id}`, () =>
					db()
						.update(routine)
						.set({ nextRunAt: r.nextRunAt })
						.where(
							and(
								eq(routine.id, r.id),
								eq(routine.enabled, true),
								next ? eq(routine.nextRunAt, next) : isNull(routine.nextRunAt),
							),
						),
				);
			});
			waitUntil(started);
			await started;
		};
		for (let i = 0; i < due.length; i += AT_ONCE)
			await Promise.all(due.slice(i, i + AT_ONCE).map(start));
	},
});

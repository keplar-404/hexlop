// Skipped unless TEST_DATABASE_URL; use a throwaway Neon branch, never production.
import { afterAll, beforeEach, describe, expect, test } from "bun:test";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"starting a due routine (TEST_DATABASE_URL)",
	async () => {
		process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
		const { db, pool } = await import("../src/db");
		const { createRun } = await import("@repo/shared/routine-queries");
		const { routine, routineRun } = await import("@repo/shared/routines");
		const { chat } = await import("@repo/shared/schema");
		const { eq } = await import("drizzle-orm");
		const userId = crypto.randomUUID();
		const id = crypto.randomUUID();
		const at = new Date("2026-01-01T09:00:00Z");
		const due = { now: new Date("2026-01-01T09:05:00Z"), next: null };
		const r = { id, userId, name: "Remind me", instructions: "Say hi" };
		const wipe = async () => {
			await db.delete(routineRun).where(eq(routineRun.userId, userId));
			await db.delete(routine).where(eq(routine.userId, userId));
			await db.delete(chat).where(eq(chat.userId, userId));
		};
		// Off, so a scheduler on the same database can't take it; each test turns it on in a transaction.
		beforeEach(async () => {
			await wipe();
			await db.insert(routine).values({
				...r,
				startAt: "2026-01-01T09:00",
				repeat: "once",
				timezone: "UTC",
				enabled: false,
				nextRunAt: at,
			});
		});
		afterAll(async () => {
			await wipe();
			await pool.end();
		});
		const time = async (d: Pick<typeof db, "select">) =>
			(await d.select().from(routine).where(eq(routine.id, id)))[0].nextRunAt;
		const runs = (d: Pick<typeof db, "select">) =>
			d.select().from(routineRun).where(eq(routineRun.userId, userId));

		test("moves its time and makes one run; a second scheduler gets none", () =>
			db.transaction(async (tx) => {
				await tx
					.update(routine)
					.set({ enabled: true })
					.where(eq(routine.id, id));
				await createRun(tx, r, "schedule", due);
				expect(await time(tx)).toBeNull();
				await expect(createRun(tx, r, "schedule", due)).rejects.toThrow(
					"no longer due",
				);
				expect(await runs(tx)).toHaveLength(1);
			}));

		test("a run that can't be created leaves its time as it was", async () => {
			await expect(
				db.transaction(async (tx) => {
					await tx
						.update(routine)
						.set({ enabled: true })
						.where(eq(routine.id, id));
					// The run row needs a trigger, so the last insert fails.
					await tx
						.transaction((inner) =>
							createRun(inner, r, null as unknown as "schedule", due),
						)
						.catch(async (e) => {
							expect(await time(tx)).toEqual(at);
							expect(await runs(tx)).toHaveLength(0);
							throw e;
						});
				}),
			).rejects.toThrow();
		});

		test("a paused or moved routine is not started", async () => {
			await expect(createRun(db, r, "schedule", due)).rejects.toThrow(
				"no longer due",
			);
			expect(await time(db)).toEqual(at);
		});

		test("a test run leaves the time alone", async () => {
			await createRun(db, r, "test");
			expect(await time(db)).toEqual(at);
			expect(await runs(db)).toHaveLength(1);
		});
	},
);

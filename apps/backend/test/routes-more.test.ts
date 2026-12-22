// Skipped unless TEST_DATABASE_URL; use a throwaway Neon branch, never production.
import { afterAll, describe, expect, test } from "bun:test";
import { routesSetup } from "./routes-setup";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"routes (TEST_DATABASE_URL)",
	async () => {
		const { cleanup, db, overLimit, inArray, users, as } = await routesSetup();
		afterAll(cleanup);

		test("memory is saved cleaned, per user, and capped", async () => {
			const [me, other] = users;
			const put = await as(me, "/api/me/memory", {
				method: "PUT",
				body: JSON.stringify({ content: " likes tea \n\n  lives in Oslo " }),
			});
			expect(await put.json()).toEqual({ content: "likes tea\nlives in Oslo" });
			const mine = await (await as(me, "/api/me/memory")).json();
			expect(mine.content).toBe("likes tea\nlives in Oslo");
			expect((await (await as(other, "/api/me/memory")).json()).content).toBe(
				"",
			);
			const big = await as(me, "/api/me/memory", {
				method: "PUT",
				body: JSON.stringify({ content: "x".repeat(mine.max + 1) }),
			});
			expect(big.status).toBe(400);
		});

		test("the rate limit counts per key and refuses over the max", async () => {
			const key = `test:${users[0]}`;
			expect(await overLimit(db, key, 2, 60_000)).toBe(false);
			expect(await overLimit(db, key, 2, 60_000)).toBe(false);
			expect(await overLimit(db, key, 2, 60_000)).toBe(true);
			expect(await overLimit(db, `test:${users[1]}`, 2, 60_000)).toBe(false);
			const amount = `by-test:${users[0]}`;
			expect(await overLimit(db, amount, 1000, 60_000, 900)).toBe(false);
			expect(await overLimit(db, amount, 1000, 60_000, 0)).toBe(false);
			expect(await overLimit(db, amount, 1000, 60_000, 200)).toBe(true);
			expect(await overLimit(db, amount, 1000, 60_000, 0)).toBe(true);
		});

		test("the runs chart counts only the owner's runs and checks its range", async () => {
			const { routine, routineRun } = await import("@repo/shared/routines");
			const rid = crypto.randomUUID();
			await db.insert(routine).values({
				id: rid,
				userId: users[0],
				name: "chart test",
				instructions: "x",
				startAt: "",
				repeat: "once",
				timezone: "UTC",
			});
			await db.insert(routineRun).values([
				{
					id: crypto.randomUUID(),
					routineId: rid,
					userId: users[0],
					chatId: crypto.randomUUID(),
					trigger: "test",
					status: "ok",
					startedAt: new Date("2026-12-10T10:00:00Z"),
				},
				{
					id: crypto.randomUUID(),
					routineId: rid,
					userId: users[0],
					chatId: crypto.randomUUID(),
					trigger: "test",
					status: "failed",
					startedAt: new Date("2026-12-10T12:00:00Z"),
				},
			]);
			try {
				const q = (from: string, to: string, unit = "day") =>
					`/api/routines/${rid}/chart?unit=${unit}&from=${from}&to=${to}`;
				const res = await as(users[0], q("2026-12-09", "2026-12-11"));
				expect(res.status).toBe(200);
				expect((await res.json()).bars).toEqual([
					{ at: "2026-12-09", ok: 0, failed: 0 },
					{ at: "2026-12-10", ok: 1, failed: 1 },
					{ at: "2026-12-11", ok: 0, failed: 0 },
				]);
				// Another user can't read it.
				expect((await as(users[1], q("2026-12-09", "2026-12-11"))).status).toBe(
					404,
				);
				// Range checks.
				const long = await as(users[0], q("2024-01-01", "2026-12-14"));
				expect(long.status).toBe(400);
				expect((await long.json()).error).toBe("Range too long");
				const back = await as(users[0], q("2026-12-14", "2026-12-01"));
				expect(back.status).toBe(400);
				expect((await back.json()).error).toBe("End date is before start date");
				expect(
					(await as(users[0], q("2026-12-01", "2026-12-14", "hour"))).status,
				).toBe(400);
			} finally {
				await db.delete(routineRun).where(inArray(routineRun.routineId, [rid]));
				await db.delete(routine).where(inArray(routine.id, [rid]));
			}
		});
	},
);

// Skipped unless TEST_DATABASE_URL; use a throwaway Neon branch, never production.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"credits for fal.ai work (TEST_DATABASE_URL)",
	async () => {
		process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
		const { db } = await import("../agent/lib/db");
		const { creditLedger, userCredit } = await import("@repo/shared/credits");
		const { eq } = await import("drizzle-orm");
		const { holdOf, startFal } = await import("../agent/lib/fal-start");
		const userId = `zz-fal-${crypto.randomUUID()}`;
		const ctx = {
			session: {
				auth: { current: { authenticator: "neon-auth", principalId: userId } },
			},
		} as never;
		const real = globalThis.fetch;
		let asked = 0;
		// fal.ai answers from here; the database is the real one.
		const fal = (status: number, id = "job") => {
			globalThis.fetch = (async (url: string, init: RequestInit) => {
				if (!String(url).startsWith("https://queue.fal.run/"))
					return real(url, init);
				asked++;
				const body = { request_id: id, status_url: "s", response_url: "r" };
				return Response.json(body, { status });
			}) as unknown as typeof fetch;
		};
		const start = (usd: number) =>
			startFal(userId, {
				run: "mureka/v9/generate/song",
				body: async () => ({}),
				usd,
				note: "Test",
				name: "song",
			});
		const left = async () => {
			const [row] = await db()
				.select()
				.from(userCredit)
				.where(eq(userCredit.userId, userId));
			return [row.monthly, row.held];
		};
		beforeAll(async () => {
			await db()
				.insert(userCredit)
				.values({
					userId,
					plan: "starter",
					monthly: 100,
					periodEnd: new Date(Date.now() + 86_400_000),
				});
		});
		afterAll(async () => {
			globalThis.fetch = real;
			await db().delete(creditLedger).where(eq(creditLedger.userId, userId));
			await db().delete(userCredit).where(eq(userCredit.userId, userId));
		});

		test("a song is reserved first and paid once, even when the step repeats", async () => {
			fal(200, `job-${userId}`);
			const job = await start(0.045);
			if ("error" in job) throw new Error(job.error);
			expect(await left()).toEqual([100, 90]);
			const pay = () =>
				holdOf(ctx, job).pay(job.usd, job.note, `media:fal:${job.id}`);
			await pay();
			await pay();
			expect(await left()).toEqual([10, 0]);
		});

		test("too few credits: fal is never asked", async () => {
			asked = 0;
			expect(await start(0.045)).toHaveProperty("error");
			expect(asked).toBe(0);
			expect(await left()).toEqual([10, 0]);
		});

		test("work fal refuses costs nothing", async () => {
			fal(422);
			expect(await start(0.001)).toHaveProperty("error");
			expect(await left()).toEqual([10, 0]);
		});
	},
);

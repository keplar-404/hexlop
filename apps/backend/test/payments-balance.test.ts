// Test payments module: real routes on a real database with throwaway users (deleted after).
// Skipped unless TEST_DATABASE_URL. Delete with the module.
import { afterAll, describe, expect, test } from "bun:test";
import { paymentsSetup } from "./payments-setup";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"test payments (TEST_DATABASE_URL)",
	async () => {
		const { cleanup, db, credits, sql, users, buy, row, usage } =
			await paymentsSetup();
		afterAll(cleanup);

		test("a pack pays back a negative extra balance first", async () => {
			const [, , , d] = users;
			await credits(db, d);
			await db.execute(
				sql`update user_credit set monthly = 0, extra = -15 where user_id = ${d}`,
			);
			await buy(d, "pack");
			expect(Number((await row(d)).extra)).toBe(9_985);
		});

		test("a paid plan past its end is not refilled by the clock, only by a payment", async () => {
			const [, , , d] = users;
			await buy(d, "standard");
			await db.execute(
				sql`update user_credit set monthly = 7, period_end = now() - interval '1 minute' where user_id = ${d}`,
			);
			const c = await credits(db, d);
			expect([c.plan, c.monthly]).toEqual(["standard", 7]);
		});

		test("usage tags purchases by reason and keeps users apart", async () => {
			const [a, , c] = users;
			await buy(a, "pack");
			await buy(c, "pack");
			await buy(c, "standard");
			const ua = await usage(a, "/purchases");
			expect(ua.purchases.map((p: { reason: string }) => p.reason)).toEqual([
				"pack",
			]);
			expect((await usage(a)).plan).toBe("basic");
			expect((await usage(a)).bought).toBeGreaterThan(0);
			const uc = await usage(c, "/purchases");
			expect(
				new Set(uc.purchases.map((p: { reason: string }) => p.reason)),
			).toEqual(new Set(["pack", "plan"]));
			// Spending (chat:-40) stays out of the purchase list.
			expect(uc.purchases.every((p: { delta: number }) => p.delta > 0)).toBe(
				true,
			);
		});

		test("the write limit stops a burst, and only accepted calls add credits", async () => {
			const [a] = users;
			const before = Number((await row(a)).extra);
			const res = await Promise.all(
				Array.from({ length: 70 }, () => buy(a, "pack")),
			);
			const ok = res.filter((r) => r.status === 200).length;
			expect(res.some((r) => r.status === 429)).toBe(true);
			expect(Number((await row(a)).extra) - before).toBe(ok * 10_000);
		});
	},
);

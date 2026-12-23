// Test payments module: real routes on a real database with throwaway users (deleted after).
// Skipped unless TEST_DATABASE_URL. Delete with the module.
import { afterAll, describe, expect, test } from "bun:test";
import { paymentsSetup } from "./payments-setup";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"test payments (TEST_DATABASE_URL)",
	async () => {
		const {
			cleanup,
			db,
			credits,
			reserve,
			settle,
			sql,
			users,
			call,
			buy,
			row,
			ledger,
		} = await paymentsSetup();
		afterAll(cleanup);

		test("refuses without a token, with bad bodies, and when switched off", async () => {
			const [a] = users;
			expect((await call(null, { item: "pack" })).status).toBe(401);
			for (const body of [
				{},
				{ item: "Pack" },
				{ item: "gold" },
				{ item: 1 },
				[],
			])
				expect((await call(a, body)).status).toBe(400);
			expect((await call(a, null, "not json")).status).toBe(400);
			process.env.HEXLOP_TEST_PAYMENTS = "0";
			expect((await buy(a, "pack")).status).toBe(404);
			process.env.HEXLOP_TEST_PAYMENTS = "1";
			// Nothing above wrote credits (the user has no row at all yet).
			expect(await row(a)).toBeUndefined();
			expect(await ledger(a)).toHaveLength(0);
		});

		test("a pack on a brand-new user makes the row and adds to extra only", async () => {
			const [a] = users;
			expect((await buy(a, "pack")).status).toBe(200);
			const r = await row(a);
			expect([r.plan, Number(r.monthly), Number(r.extra)]).toEqual([
				"basic",
				0,
				8_000,
			]);
			expect(await ledger(a)).toEqual([
				{ reason: "pack", delta: 8_000, note: "Credit pack" },
			]);
		});

		test("parallel packs each count exactly once", async () => {
			const [, b] = users;
			const res = await Promise.all(
				Array.from({ length: 12 }, () => buy(b, "pack")),
			);
			const ok = res.filter((r) => r.status === 200).length;
			expect(ok).toBe(12);
			expect(Number((await row(b)).extra)).toBe(ok * 8_000);
			expect((await ledger(b)).length).toBe(ok);
		});

		test("upgrade, downgrade and re-buy the same plan reset monthly; extra and holds untouched", async () => {
			const [, , c] = users;
			await credits(db, c);
			await buy(c, "pack");
			// Running work holds 50 credits while the plan changes.
			expect(await reserve(db, c, "turn-1", "turn-1:0", 50)).toBe(50);
			await db.execute(
				sql`update user_credit set monthly = 3 where user_id = ${c}`,
			);
			expect((await buy(c, "standard")).status).toBe(200);
			let r = await row(c);
			expect([
				r.plan,
				Number(r.monthly),
				Number(r.extra),
				Number(r.held),
			]).toEqual(["standard", 31_250, 8_000, 50]);
			const end = new Date(r.period_end).getTime();
			expect(end - Date.now()).toBeGreaterThan(27 * 86_400_000);
			// The turn finishes after the switch: it pays from the new plan's credits.
			await settle(db, c, "turn-1", "chat:turn-1", 40, "chat");
			r = await row(c);
			expect([Number(r.monthly), Number(r.held)]).toEqual([31_210, 0]);
			expect((await buy(c, "premium")).status).toBe(200);
			expect((await buy(c, "premium")).status).toBe(200);
			expect((await buy(c, "basic")).status).toBe(200);
			r = await row(c);
			expect([r.plan, Number(r.monthly), Number(r.extra)]).toEqual([
				"basic",
				0,
				8_000,
			]);
			expect((await ledger(c)).map((l) => `${l.reason}:${l.delta}`)).toEqual([
				"pack:8000",
				"plan:31250",
				"chat:-40",
				"plan:133000",
				"plan:133000",
			]);
		});
	},
);

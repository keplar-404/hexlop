// Computer holds: each window stays held until the run is billed, and a held window passes at 0 left.
// Skipped unless TEST_DATABASE_URL.
import { afterAll, describe, expect, test } from "bun:test";
import { prepayComputer } from "@repo/shared/credit-holds";
import { billingSetup } from "./billing-setup";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"computer holds (TEST_DATABASE_URL)",
	async () => {
		const { cleanup, db, credits, newUser, pay, spend } = await billingSetup();
		afterAll(cleanup);
		const IDLE = 5 * 60_000;

		test("a second call in a held window passes even with nothing left", async () => {
			const u = newUser();
			await pay(u, `p-${u}`, "pack", "pack", 1000);
			const c = await credits(db, u);
			await spend(u, c.available - 100);
			await prepayComputer(db, u, IDLE, "test");
			expect((await credits(db, u)).available).toBe(0);
			await prepayComputer(db, u, IDLE, "test");
		});

		test("earlier windows stay held while it runs", async () => {
			const u = newUser();
			await pay(u, `p-${u}`, "pack", "pack", 1000);
			const held = async () => {
				const c = await credits(db, u);
				return c.left - c.available;
			};
			const before = await held();
			const now = Date.now();
			const realNow = Date.now;
			try {
				await prepayComputer(db, u, IDLE, "test");
				Date.now = () => now + IDLE;
				await prepayComputer(db, u, IDLE, "test");
			} finally {
				Date.now = realNow;
			}
			// Two windows plus the one ahead: 3 × 5 min × 15.
			expect((await held()) - before).toBe(225);
		});
	},
);

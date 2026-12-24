// Computer holds: each window stays held until the run is billed, and a held window passes at 0 left.
// Skipped unless TEST_DATABASE_URL.
import { afterAll, describe, expect, test } from "bun:test";
import { keepOn } from "@repo/shared/computer-run";
import type { Desktop } from "@repo/shared/computer-stream";
import { IDLE_MS, prepayComputer } from "@repo/shared/credit-holds";
import { billingSetup } from "./billing-setup";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"computer holds (TEST_DATABASE_URL)",
	async () => {
		const { cleanup, db, credits, newUser, pay, spend } = await billingSetup();
		afterAll(cleanup);
		const IDLE = IDLE_MS;

		test("a second call in a held window passes even with nothing left", async () => {
			const u = newUser();
			await pay(u, `p-${u}`, "pack", "pack", 1000);
			const c = await credits(db, u);
			await spend(u, c.available - 100);
			await prepayComputer(db, u, IDLE);
			expect((await credits(db, u)).available).toBe(0);
			await prepayComputer(db, u, IDLE);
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
				await prepayComputer(db, u, IDLE);
				Date.now = () => now + IDLE;
				await prepayComputer(db, u, IDLE);
			} finally {
				Date.now = realNow;
			}
			// Two windows plus the one ahead: 3 × 10 min × 15.
			expect((await held()) - before).toBe(450);
		});

		test("a long step keeps the computer on, and only while there are credits", async () => {
			const run = async (available: number) => {
				const u = newUser();
				await pay(u, `p-${u}`, "pack", "pack", 1000);
				await spend(u, (await credits(db, u)).available - available);
				const resets: number[] = [];
				const sbx = { setTimeout: async (ms: number) => resets.push(ms) };
				const stop = keepOn(db, u, sbx as unknown as Desktop, 1_000);
				await new Promise((r) => setTimeout(r, 3_500));
				stop();
				await new Promise((r) => setTimeout(r, 1_000));
				const seen = resets.length;
				await new Promise((r) => setTimeout(r, 1_500));
				expect(resets.length).toBe(seen); // stopped with the step
				return resets;
			};
			const [paid, broke] = await Promise.all([run(500), run(0)]);
			expect(paid[0]).toBe(IDLE);
			expect(broke).toEqual([]);
		}, 20_000);
	},
);

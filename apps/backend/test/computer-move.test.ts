// The lock on a computer changing size. Skipped unless TEST_DATABASE_URL.
import { afterAll, describe, expect, test } from "bun:test";
import { claimMove, keepMove, wasCut } from "@repo/shared/computer-move";
import { userComputer } from "@repo/shared/schema";
import { eq } from "drizzle-orm";
import { billingSetup } from "./billing-setup";

test("a lock that ran out means the move was cut short", () => {
	expect(wasCut({ movingUntil: new Date(Date.now() - 1) })).toBe(true);
	expect(wasCut({ movingUntil: new Date(Date.now() + 9e3) })).toBe(false);
	expect(wasCut({ movingUntil: null })).toBe(false);
});

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"computer move (TEST_DATABASE_URL)",
	async () => {
		const { cleanup, db, newUser } = await billingSetup();
		const u = newUser();
		const mine = eq(userComputer.userId, u);
		afterAll(async () => {
			await db.delete(userComputer).where(mine);
			await cleanup();
		});

		test("one move at a time; a dead one is taken over and can't write any more", async () => {
			await db
				.insert(userComputer)
				.values({ userId: u, sandboxId: "old", streamPassword: "x" });
			const first = await claimMove(db, u);
			if (!first) throw new Error("not claimed");
			const lock = keepMove(db, first, () => []);
			expect(await claimMove(db, u)).toBeUndefined();
			// Two writes at once both land.
			const later = new Date(Date.now() + 60_000);
			await Promise.all([
				lock.set({ movingUntil: later }),
				lock.set({ size: "2x4" }),
			]);
			// The server died: its lock runs out and another takes the computer.
			await lock.set({ movingUntil: new Date(Date.now() - 1000) });
			expect(await claimMove(db, u)).toBeDefined();
			await expect(lock.set({ sandboxId: "wrong" })).rejects.toThrow();
			await lock.stop();
			const [row] = await db.select().from(userComputer).where(mine);
			expect(row?.sandboxId).toBe("old");
		});
	},
);

// Billing module: the credit rules for payments, refunds and chargebacks, on a real database with
// throwaway users (deleted after). Provider-neutral: events go straight to applyEvent.
// Skipped unless TEST_DATABASE_URL (a branch with migration 0031 applied).
import { afterAll, describe, expect, test } from "bun:test";
import { billingSetup } from "./billing-setup";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"billing rules (TEST_DATABASE_URL)",
	async () => {
		const { cleanup, db, applyEvent, credits, newUser, P, pay, spend } =
			await billingSetup();
		afterAll(cleanup);

		test("a redelivered payment adds credits once", async () => {
			const u = newUser();
			await pay(u, `p-${u}`, "pack", "pack", 1000);
			await pay(u, `p-${u}`, "pack", "pack", 1000);
			const c = await credits(db, u);
			expect(c.extra).toBe(8_000);
		});

		test("plan: full grant, renewal replaces leftovers (no roll-over)", async () => {
			const u = newUser();
			await pay(u, `a-${u}`, "premium", "new", 9500);
			await spend(u, 30_000);
			expect((await credits(db, u)).monthly).toBe(103_000);
			// Scheduled downgrade lands at renewal: Standard's 31,250, not added on top.
			await pay(u, `b-${u}`, "standard", "renewal", 2500);
			const c = await credits(db, u);
			expect(c.plan).toBe("standard");
			expect(c.monthly).toBe(31_250);
		});

		test("upgrade at full price: new grant plus the old plan's leftover", async () => {
			const u = newUser();
			await pay(u, `a-${u}`, "standard", "new", 2500);
			await spend(u, 10_000); // of Standard's 31,250 (it replaced Basic's grant)
			await pay(u, `b-${u}`, "premium", "upgrade", 9500);
			const c = await credits(db, u);
			expect(c.plan).toBe("premium");
			expect(c.monthly).toBe(133_000 + 21_250);
			await pay(u, `c-${u}`, "premium", "upgrade", 1500); // underpaid: nothing
			expect((await credits(db, u)).monthly).toBe(133_000 + 21_250);
		});

		test("one of our promo codes grants the plan at $0", async () => {
			const u = newUser();
			await applyEvent(db, P, {
				type: "paid",
				paymentId: `promo-${u}`,
				userId: u,
				item: "standard",
				reason: "new",
				cents: 0,
				promo: "promo_test",
			});
			const c = await credits(db, u);
			expect(c.plan).toBe("standard");
			expect(c.monthly).toBe(31_250);
		});

		test("the same promo code a second time grants nothing and cancels", async () => {
			const u = newUser();
			const use = (n: number) =>
				applyEvent(db, P, {
					type: "paid",
					paymentId: `promo${n}-${u}`,
					subscriptionId: `ps${n}-${u}`,
					userId: u,
					item: "premium",
					reason: "new",
					cents: 0,
					promo: "promo_again",
				});
			await use(1);
			const follow = await use(2);
			expect(follow.cancelSubscription).toBe(`${P}:ps2-${u}`);
			expect((await credits(db, u)).monthly).toBe(133_000);
		});

		test("two payments with one promo at once: one is granted, the other cancelled", async () => {
			const u = newUser();
			const use = (n: number) =>
				applyEvent(db, P, {
					type: "paid",
					paymentId: `race${n}-${u}`,
					subscriptionId: `rs${n}-${u}`,
					userId: u,
					item: "premium",
					reason: "new",
					cents: 0,
					promo: "promo_race",
				});
			const follows = await Promise.all([use(1), use(2)]);
			expect(follows.filter((f) => f.cancelSubscription)).toHaveLength(1);
			expect((await credits(db, u)).monthly).toBe(133_000);
		});

		test("a renewal that carries the promo is not a reuse", async () => {
			const u = newUser();
			const pay = (n: number, reason: "new" | "renewal") =>
				applyEvent(db, P, {
					type: "paid",
					paymentId: `renew${n}-${u}`,
					subscriptionId: `rn-${u}`,
					userId: u,
					item: "standard",
					reason,
					cents: 0,
					promo: "promo_months",
				});
			await pay(1, "new");
			expect((await pay(2, "renewal")).cancelSubscription).toBeUndefined();
		});
	},
);

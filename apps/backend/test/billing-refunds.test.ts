// Billing module: the credit rules for payments, refunds and chargebacks, on a real database with
// throwaway users (deleted after). Provider-neutral: events go straight to applyEvent.
// Skipped unless TEST_DATABASE_URL (a branch with migration 0031 applied).
import { afterAll, describe, expect, test } from "bun:test";
import { billingSetup } from "./billing-setup";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"billing rules (TEST_DATABASE_URL)",
	async () => {
		const {
			cleanup,
			db,
			applyEvent,
			billingBlocked,
			credits,
			sql,
			newUser,
			P,
			pay,
			spend,
		} = await billingSetup();
		afterAll(cleanup);

		test("partial and full refunds take back their share once; used credits become debt", async () => {
			const u = newUser();
			await pay(u, `a-${u}`, "pack", "pack", 1000);
			await spend(u, 6000); // no plan credits: all from the pack
			await applyEvent(db, P, {
				type: "refunded",
				refundId: `r1-${u}`,
				paymentId: `a-${u}`,
				share: 0.5,
			});
			await applyEvent(db, P, {
				type: "refunded",
				refundId: `r1-${u}`,
				paymentId: `a-${u}`,
				share: 0.5,
			}); // same refund again: no change
			expect((await credits(db, u)).extra).toBe(2000 - 4000);
			await applyEvent(db, P, {
				type: "refunded",
				refundId: `r2-${u}`,
				paymentId: `a-${u}`,
				share: 1, // more than is left: capped at the rest
			});
			const c = await credits(db, u);
			expect(c.extra).toBe(-6000);
			expect(c.available).toBeLessThan(0);
		});

		test("refunded after the plan ended: only used credits become debt, not the expired ones", async () => {
			for (const used of [0, 4_000]) {
				const u = newUser();
				await pay(u, `pack-${u}`, "pack", "pack", 1000);
				await pay(u, `old-${u}`, "standard", "new", 2500);
				await pay(u, `new-${u}`, "premium", "upgrade", 9500);
				await spend(u, used);
				await db.execute(
					sql`insert into credit_ledger (id, user_id, delta, reason) values (${`use-${u}`}, ${u}, ${-used}, 'chat')`,
				);
				// The newest first: its refund ends the plan, and the older plan's credits go with it.
				for (const id of ["new", "old"])
					await applyEvent(db, P, {
						type: "refunded",
						refundId: `r-${id}-${u}`,
						paymentId: `${id}-${u}`,
						share: 1,
					});
				const c = await credits(db, u);
				expect([c.plan, c.monthly, c.extra]).toEqual(["basic", 0, 8000 - used]);
			}
		});

		test("chargeback: credits back, Basic, blocked; won restores them", async () => {
			const u = newUser();
			await pay(u, `a-${u}`, "premium", "new", 9500);
			await applyEvent(db, P, {
				type: "subscription",
				subscriptionId: `s-${u}`,
				userId: u,
				plan: "premium",
				active: true,
				cancelAtPeriodEnd: false,
			});
			const follow = await applyEvent(db, P, {
				type: "disputed",
				disputeId: `d-${u}`,
				paymentId: `a-${u}`,
			});
			expect(follow.cancelSubscription).toBe(`${P}:s-${u}`);
			let c = await credits(db, u);
			expect(c.plan).toBe("basic");
			expect(c.monthly).toBe(0);
			expect(await billingBlocked(db, u)).toBe(true);
			await applyEvent(db, P, {
				type: "dispute_won",
				disputeId: `d-${u}`,
				paymentId: `a-${u}`,
			});
			c = await credits(db, u);
			expect(c.extra).toBe(133_000);
			expect(await billingBlocked(db, u)).toBe(false);
		});

		test("a dispute first heard of as lost still takes the credits back", async () => {
			const u = newUser();
			await pay(u, `a-${u}`, "pack", "pack", 1000);
			await applyEvent(db, P, {
				type: "dispute_lost",
				disputeId: `d-${u}`,
				paymentId: `a-${u}`,
			});
			expect((await credits(db, u)).extra).toBe(0);
			expect(await billingBlocked(db, u)).toBe(true);
		});

		test("a paid plan with no renewal 2 days after its end falls back to Basic", async () => {
			const u = newUser();
			await pay(u, `a-${u}`, "standard", "new", 2500);
			await db.execute(
				sql`update user_credit set period_end = now() - interval '1 day' where user_id = ${u}`,
			);
			expect((await credits(db, u)).plan).toBe("standard"); // grace
			await db.execute(
				sql`update user_credit set period_end = now() - interval '3 days' where user_id = ${u}`,
			);
			const c = await credits(db, u);
			expect(c.plan).toBe("basic");
			expect(c.monthly).toBe(0);
		});
	},
);

// Billing module: the credit rules for payments, refunds and chargebacks, on a real database with
// throwaway users (deleted after). Provider-neutral: events go straight to applyEvent.
// Skipped unless TEST_DATABASE_URL (a branch with migration 0031 applied).
import { afterAll, describe, expect, test } from "bun:test";

const dbUrl = process.env.TEST_DATABASE_URL;
const users: string[] = [];
const newUser = () => {
	const u = `zz-bill-${crypto.randomUUID()}`;
	users.push(u);
	return u;
};

describe.skipIf(!dbUrl)("billing rules (TEST_DATABASE_URL)", async () => {
	process.env.DATABASE_URL = dbUrl;
	const { db } = await import("../src/db");
	const { applyEvent } = await import("@repo/shared/billing-apply");
	const { billingBlocked } = await import("@repo/shared/billing");
	const { credits } = await import("@repo/shared/credits");
	const { sql } = await import("drizzle-orm");
	const P = "t";
	const pay = (
		userId: string,
		paymentId: string,
		item: "standard" | "premium" | "pack",
		reason: "new" | "renewal" | "upgrade" | "pack",
		cents: number,
	) =>
		applyEvent(db, P, {
			type: "paid",
			paymentId,
			userId,
			item,
			reason,
			cents,
		});
	const spend = (u: string, n: number) =>
		db.execute(sql`
			update user_credit set monthly = greatest(monthly - ${n}, 0),
				extra = extra - greatest(${n} - monthly, 0) where user_id = ${u}`);

	afterAll(async () => {
		for (const u of users) {
			await db.execute(sql`delete from billing_payment where user_id = ${u}`);
			await db.execute(
				sql`delete from billing_subscription where user_id = ${u}`,
			);
			await db.execute(sql`delete from credit_ledger where user_id = ${u}`);
			await db.execute(sql`delete from user_credit where user_id = ${u}`);
		}
	});

	test("a redelivered payment adds credits once", async () => {
		const u = newUser();
		await pay(u, `p-${u}`, "pack", "pack", 1000);
		await pay(u, `p-${u}`, "pack", "pack", 1000);
		const c = await credits(db, u);
		expect(c.extra).toBe(10_000);
	});

	test("plan: full grant, renewal replaces leftovers (no roll-over)", async () => {
		const u = newUser();
		await pay(u, `a-${u}`, "premium", "new", 5000);
		await spend(u, 30_000);
		expect((await credits(db, u)).monthly).toBe(40_000);
		// Scheduled downgrade lands at renewal: Standard's 25,000, not added on top.
		await pay(u, `b-${u}`, "standard", "renewal", 2000);
		const c = await credits(db, u);
		expect(c.plan).toBe("standard");
		expect(c.monthly).toBe(25_000);
	});

	test("upgrade at full price: new grant plus the old plan's leftover", async () => {
		const u = newUser();
		await pay(u, `a-${u}`, "standard", "new", 2000);
		await spend(u, 10_000); // of Standard's 25,000 (it replaced Basic's grant)
		await pay(u, `b-${u}`, "premium", "upgrade", 5000);
		const c = await credits(db, u);
		expect(c.plan).toBe("premium");
		expect(c.monthly).toBe(70_000 + 15_000);
		await pay(u, `c-${u}`, "premium", "upgrade", 1500); // underpaid: nothing
		expect((await credits(db, u)).monthly).toBe(70_000 + 15_000);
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
		expect(c.monthly).toBe(25_000);
	});

	test("partial and full refunds take back their share once; used credits become debt", async () => {
		const u = newUser();
		await pay(u, `a-${u}`, "pack", "pack", 1000);
		await spend(u, 1000 + 6000); // Basic's 1,000 first, then 6,000 of the pack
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
		expect((await credits(db, u)).extra).toBe(4000 - 5000);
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

	test("chargeback: credits back, Basic, blocked; won restores them", async () => {
		const u = newUser();
		await pay(u, `a-${u}`, "premium", "new", 5000);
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
		expect(c.extra).toBe(70_000);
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
		await pay(u, `a-${u}`, "standard", "new", 2000);
		await db.execute(
			sql`update user_credit set period_end = now() - interval '1 day' where user_id = ${u}`,
		);
		expect((await credits(db, u)).plan).toBe("standard"); // grace
		await db.execute(
			sql`update user_credit set period_end = now() - interval '3 days' where user_id = ${u}`,
		);
		const c = await credits(db, u);
		expect(c.plan).toBe("basic");
		expect(c.monthly).toBe(1000);
	});
});

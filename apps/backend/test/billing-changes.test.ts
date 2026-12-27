// Which plan a user keeps when payments, refunds and cancellations cross. Real database, throwaway users.
// Skipped unless TEST_DATABASE_URL.
import { afterAll, describe, expect, test } from "bun:test";
import type { BillingEvent } from "@repo/shared/billing";
import type { PaidPlan } from "@repo/shared/credits";
import { billingSetup } from "./billing-setup";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"plan changes (TEST_DATABASE_URL)",
	async () => {
		const { cleanup, db, applyEvent, credits, newUser, P, sql, spend } =
			await billingSetup();
		afterAll(cleanup);
		const CENTS = { starter: 1500, standard: 2500, premium: 9500 };
		type Reason = "new" | "renewal" | "upgrade";

		// A payment as Whop reports it: its subscription first, then the money.
		const buy = async (
			u: string,
			sub: string,
			plan: PaidPlan,
			reason: Reason,
			id = `${sub}-pay`,
		) => {
			const events: BillingEvent[] = [
				{
					type: "subscription",
					subscriptionId: `${sub}-${u}`,
					userId: u,
					plan,
					active: true,
					cancelAtPeriodEnd: false,
				},
				{
					type: "paid",
					paymentId: `${id}-${u}`,
					subscriptionId: `${sub}-${u}`,
					userId: u,
					item: plan,
					reason,
					cents: CENTS[plan],
				},
			];
			const first = await applyEvent(db, P, events[0]);
			await applyEvent(db, P, events[1]);
			return first.cancelSubscription;
		};
		const refund = (u: string, id: string, share = 1, n = 1) =>
			applyEvent(db, P, {
				type: "refunded",
				refundId: `r${n}-${id}-${u}`,
				paymentId: `${id}-${u}`,
				share,
			});
		const now = async (u: string) => {
			const c = await credits(db, u);
			return [c.plan, c.monthly, c.extra];
		};

		test("two checkouts at once: refunding the extra one keeps the plan", async () => {
			const u = newUser();
			await buy(u, "a", "standard", "new");
			expect(await buy(u, "b", "standard", "new")).toBe(`${P}:a-${u}`);
			expect(await refund(u, "a-pay")).toEqual({});
			expect(await now(u)).toEqual(["standard", 31_250, 0]);
		});

		test("after an upgrade: refunding the old plan takes back only its credits", async () => {
			const u = newUser();
			await buy(u, "a", "starter", "new");
			await buy(u, "b", "premium", "upgrade");
			expect(await now(u)).toEqual(["premium", 148_000, 0]);
			expect(await refund(u, "a-pay")).toEqual({});
			expect(await now(u)).toEqual(["premium", 133_000, 0]);
		});

		test("after a renewal: refunding last month keeps this month", async () => {
			const u = newUser();
			await buy(u, "a", "standard", "new");
			await buy(u, "a", "standard", "renewal", "month2");
			expect(await refund(u, "a-pay")).toEqual({});
			expect(await now(u)).toEqual(["standard", 31_250, 0]);
		});

		test("refunding the plan in use ends it, also when Whop asks twice", async () => {
			for (const plan of ["starter", "standard", "premium"] as const) {
				const u = newUser();
				await buy(u, "a", plan, "new");
				const cancel = { cancelSubscription: `${P}:a-${u}` };
				expect(await refund(u, "a-pay")).toEqual(cancel);
				expect(await now(u)).toEqual(["basic", 0, 0]);
				// The first cancel may have failed: asked again, charged once.
				expect(await refund(u, "a-pay")).toEqual(cancel);
				expect(await now(u)).toEqual(["basic", 0, 0]);
			}
		});

		test("both checkouts refunded: no plan and no debt", async () => {
			const u = newUser();
			await buy(u, "a", "standard", "new");
			await buy(u, "b", "standard", "new");
			await refund(u, "b-pay");
			await refund(u, "a-pay");
			expect(await now(u)).toEqual(["basic", 0, 0]);
		});

		test("half refunded keeps the plan, also when that half is sent twice", async () => {
			const u = newUser();
			await buy(u, "a", "standard", "new");
			await spend(u, 10_000);
			for (const _ of [1, 2]) expect(await refund(u, "a-pay", 0.5)).toEqual({});
			expect(await now(u)).toEqual(["standard", 5_625, 0]);
		});

		test("a refund sent again after buying a new plan leaves the new one alone", async () => {
			const u = newUser();
			await buy(u, "a", "standard", "new");
			await refund(u, "a-pay");
			await buy(u, "b", "premium", "new");
			expect(await refund(u, "a-pay")).toEqual({});
			expect(await now(u)).toEqual(["premium", 133_000, 0]);
		});

		test("the old plan renews before it could be ended: the new plan stays", async () => {
			for (const [from, to] of [
				["starter", "standard"],
				["starter", "premium"],
				["standard", "premium"],
			] as const) {
				const u = newUser();
				await buy(u, "old", from, "new");
				await buy(u, "new", to, "upgrade");
				const before = await now(u);
				// Asked again to end the old one, never the new one.
				expect(await buy(u, "old", from, "renewal", "late")).toBe(
					`${P}:old-${u}`,
				);
				expect(await now(u)).toEqual(before);
				const [late] = (
					await db.execute(
						sql`select status, credits from billing_payment where id = ${`${P}:late-${u}`}`,
					)
				).rows;
				expect(late).toEqual({ status: "replaced", credits: 0 });
				expect(await refund(u, "late")).toEqual({});
				expect(await now(u)).toEqual(before);
			}
		});
	},
);

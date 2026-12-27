// Switching to a lower plan: nothing changes until the renewal. Skipped unless TEST_DATABASE_URL.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { latestSubscription } from "@repo/shared/billing";
import type { PaidPlan, Plan } from "@repo/shared/credits";
import { Hono } from "hono";
import type { Env } from "../src/auth";
import { whop } from "../src/billing/providers/whop";
import { billingSetup } from "./billing-setup";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"switch to a lower plan (TEST_DATABASE_URL)",
	async () => {
		const { applyEvent, cleanup, credits, db, newUser, spend } =
			await billingSetup();
		const { billingChange } = await import("../src/billing/change");
		const real = { ...whop };
		// Whop's side: one subscription per id.
		const subs = new Map<string, ReturnType<typeof subscription>>();
		const subscription = (u: string, plan: Plan) => ({
			type: "subscription" as const,
			subscriptionId: `s-${u}`,
			userId: u,
			plan,
			active: true,
			cancelAtPeriodEnd: false,
			scheduledPlan: null as Plan | null,
			periodEnd: new Date(Date.now() + 30 * 86_400_000),
		});
		const change = async (id: string, set: object) => {
			const s = subs.get(id);
			if (!s) throw new Error(`no subscription ${id}`);
			return Object.assign(s, set);
		};
		beforeAll(() => {
			Object.assign(whop, {
				ready: () => true,
				sells: () => true,
				checkout: async () => "https://pay.test",
				scheduleChange: (id: string, plan: Plan | null) =>
					change(id, { scheduledPlan: plan }),
				// Whop drops a scheduled switch when a cancellation is set.
				cancelAtPeriodEnd: (id: string, on: boolean) =>
					change(id, { cancelAtPeriodEnd: on, scheduledPlan: null }),
			});
		});
		afterAll(async () => {
			Object.assign(whop, real);
			await cleanup();
		});

		const pay = (u: string, plan: PaidPlan, id: string, cents: number) =>
			applyEvent(db, "whop", {
				type: "paid",
				paymentId: `${id}-${u}`,
				subscriptionId: `s-${u}`,
				userId: u,
				item: plan,
				reason: id === "first" ? "new" : "renewal",
				cents,
			});
		const on = async (plan: PaidPlan, cents: number) => {
			const u = newUser();
			const s = subscription(u, plan);
			subs.set(s.subscriptionId, s);
			await applyEvent(db, "whop", s);
			await pay(u, plan, "first", cents);
			return u;
		};
		const ask = async (u: string, plan: Plan) => {
			const app = new Hono<Env>()
				.use(async (c, next) => {
					c.set("user", { id: u } as Env["Variables"]["user"]);
					await next();
				})
				.route("/", billingChange);
			const r = await app.request("/change", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ plan }),
			});
			return [r.status, ((await r.json()) as { done?: string }).done];
		};
		const now = async (u: string) => {
			const c = await credits(db, u);
			const s = await latestSubscription(db, u);
			return [c.plan, c.monthly, s?.scheduled_plan];
		};

		test("the plan and its credits stay until the renewal, which brings the lower plan's", async () => {
			const u = await on("premium", 9500);
			await spend(u, 3_000);
			expect(await ask(u, "starter")).toEqual([200, "scheduled"]);
			expect(await now(u)).toEqual(["premium", 130_000, "starter"]);

			const s = await change(`s-${u}`, {
				plan: "starter",
				scheduledPlan: null,
			});
			await applyEvent(db, "whop", s);
			for (const _ of [1, 2]) await pay(u, "starter", "month2", 1500);
			expect(await now(u)).toEqual(["starter", 15_000, null]);
		});

		test("undone, changed to another plan, or replaced by a cancellation", async () => {
			const u = await on("premium", 9500);
			await ask(u, "starter");
			expect(await ask(u, "premium")).toEqual([200, "kept"]);
			expect(await now(u)).toEqual(["premium", 133_000, null]);
			await ask(u, "starter");
			await ask(u, "standard");
			expect(await now(u)).toEqual(["premium", 133_000, "standard"]);
			await ask(u, "basic");
			expect(await now(u)).toEqual(["premium", 133_000, null]);
			// A cancelled plan stays cancelled: no switch, no renewal at the old price.
			expect((await ask(u, "starter"))[0]).toBe(409);
			expect(subs.get(`s-${u}`)?.cancelAtPeriodEnd).toBe(true);
		});

		test("a higher plan is still a checkout, never a scheduled switch", async () => {
			const u = await on("starter", 1500);
			expect(await ask(u, "premium")).toEqual([200, "checkout"]);
			expect(await now(u)).toEqual(["starter", 15_000, null]);
		});
	},
);

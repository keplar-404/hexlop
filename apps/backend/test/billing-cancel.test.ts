// The webhook route while the provider can't cancel. Skipped unless TEST_DATABASE_URL.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { BillingEvent } from "@repo/shared/billing";
import { whop } from "../src/billing/providers/whop";
import { billingSetup } from "./billing-setup";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"failed cancels (TEST_DATABASE_URL)",
	async () => {
		const { cleanup, credits, newUser } = await billingSetup();
		const { billingWebhook } = await import("../src/billing/routes");
		const real = { ...whop };
		let down = true;
		const cancelled: string[] = [];
		// Only the signature and the network are replaced.
		beforeAll(() => {
			Object.assign(whop, {
				ready: () => true,
				parseWebhook: async (body: string) => JSON.parse(body),
				cancelNow: async (id: string) => {
					if (down) throw new Error("503");
					cancelled.push(id);
				},
			});
		});
		afterAll(async () => {
			Object.assign(whop, real);
			await cleanup();
		});
		const send = async (...events: BillingEvent[]) =>
			(
				await billingWebhook.request("/", {
					method: "POST",
					body: JSON.stringify(events),
				})
			).status;

		test("an upgrade gives its credits at once and is sent again until the old plan is cancelled", async () => {
			const u = newUser();
			const sub = (id: string, plan: "starter" | "premium", active = true) =>
				({
					type: "subscription",
					subscriptionId: `${id}-${u}`,
					userId: u,
					plan,
					active,
					cancelAtPeriodEnd: false,
				}) as const;
			const paid = (id: string, item: "starter" | "premium", cents: number) =>
				({
					type: "paid",
					paymentId: `${id}-${u}`,
					subscriptionId: `${id}-${u}`,
					userId: u,
					item,
					reason: item === "premium" ? "upgrade" : "new",
					cents,
				}) as const;
			const upgrade = [sub("new", "premium"), paid("new", "premium", 9500)];

			expect(
				await send(sub("old", "starter"), paid("old", "starter", 1500)),
			).toBe(200);
			expect(await send(...upgrade)).toBe(500);
			expect(await planOf(u)).toEqual(["premium", 148_000]);
			down = false;
			expect(await send(...upgrade)).toBe(200);
			expect(cancelled).toEqual([`old-${u}`]);
			expect(await planOf(u)).toEqual(["premium", 148_000]);
			// Whop says it ended: nothing left to cancel.
			expect(await send(sub("old", "starter", false))).toBe(200);
			expect(await send(sub("new", "premium"))).toBe(200);
			expect(cancelled).toHaveLength(1);
			expect(await planOf(u)).toEqual(["premium", 148_000]);
		});

		const planOf = async (u: string) => {
			const { db } = await import("../src/db");
			const c = await credits(db, u);
			return [c.plan, c.monthly];
		};
	},
);

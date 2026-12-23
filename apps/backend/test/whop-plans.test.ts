import { expect, test } from "bun:test";
import { PAID } from "@repo/shared/credits";
import { whop } from "../src/billing/providers/whop";
import { whopEvents } from "../src/billing/providers/whop-events";

process.env.DATABASE_URL =
	process.env.TEST_DATABASE_URL ?? "postgres://u:p@localhost/db";

test("a payment for every plan on sale is recognised", async () => {
	for (const plan of PAID) {
		const key = `WHOP_${plan.toUpperCase()}_VARIANT`;
		const before = process.env[key];
		process.env[key] = `plan_${plan}`;
		const events = await whopEvents("payment.succeeded", {
			id: "pay_1",
			variant_id: `plan_${plan}`,
			usd_total: 10,
			metadata: { userId: "u" },
		});
		if (before === undefined) delete process.env[key];
		else process.env[key] = before;
		expect(events).toMatchObject([{ type: "paid", item: plan, cents: 1000 }]);
	}
});

const KEYS = ["API_KEY", "ACCOUNT_ID", "WEBHOOK_SECRET"].concat(
	PAID.map((p) => `${p.toUpperCase()}_VARIANT`),
);
// Every Whop setting present except Starter's plan; restores the old ones after.
async function withoutStarter(run: () => Promise<void> | void) {
	const before = KEYS.map((k) => process.env[`WHOP_${k}`]);
	for (const k of KEYS) process.env[`WHOP_${k}`] = "x";
	delete process.env.WHOP_STARTER_VARIANT;
	try {
		await run();
	} finally {
		KEYS.forEach((k, i) => {
			if (before[i] === undefined) delete process.env[`WHOP_${k}`];
			else process.env[`WHOP_${k}`] = before[i];
		});
	}
}

test("without Starter's variant only Starter is off; webhooks still arrive", () =>
	withoutStarter(async () => {
		expect(whop.ready()).toBe(true);
		expect(whop.sells("starter")).toBe(false);
		for (const item of ["standard", "premium", "pack"] as const)
			expect(whop.sells(item)).toBe(true);
		// 400 = read and refused for its signature; 404 would mean payments are off.
		const { billingWebhook } = await import("../src/billing/routes");
		const res = await billingWebhook.request("/", {
			method: "POST",
			body: "{}",
		});
		expect(res.status).toBe(400);
	}));

test("our payment for a plan with no variant fails, so Whop retries it", () =>
	withoutStarter(async () => {
		const pay = (metadata: object) =>
			whopEvents("payment.succeeded", {
				id: "pay_1",
				variant_id: "plan_lost",
				metadata,
			});
		await expect(pay({ userId: "u", item: "starter" })).rejects.toThrow(
			"no plan",
		);
		expect(await pay({})).toEqual([]); // someone else's product
	}));

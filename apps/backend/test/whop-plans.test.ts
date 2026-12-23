import { expect, test } from "bun:test";
import { PAID } from "@repo/shared/credits";
import { whop } from "../src/billing/providers/whop";
import { whopEvents } from "../src/billing/providers/whop-events";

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

test("checkout is off while any plan has no variant", () => {
	const names = ["API_KEY", "ACCOUNT_ID", "WEBHOOK_SECRET"].concat(
		PAID.map((p) => `${p.toUpperCase()}_VARIANT`),
	);
	const before = { ...process.env };
	for (const n of names) process.env[`WHOP_${n}`] = "x";
	expect(whop.ready()).toBe(true);
	for (const p of PAID) {
		const key = `WHOP_${p.toUpperCase()}_VARIANT`;
		delete process.env[key];
		expect(whop.ready()).toBe(false);
		process.env[key] = "x";
	}
	for (const n of names) {
		const old = before[`WHOP_${n}`];
		if (old === undefined) delete process.env[`WHOP_${n}`];
		else process.env[`WHOP_${n}`] = old;
	}
});

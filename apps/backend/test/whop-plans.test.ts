import { expect, test } from "bun:test";
import { PAID } from "@repo/shared/credits";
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

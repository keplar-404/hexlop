import { afterEach, expect, test } from "bun:test";
import { whop } from "../src/billing/providers/whop";
import { whopEvents } from "../src/billing/providers/whop-events";

const real = globalThis.fetch;
const { WHOP_API_KEY, WHOP_STANDARD_VARIANT } = process.env;
afterEach(() => {
	globalThis.fetch = real;
	for (const [k, v] of Object.entries({ WHOP_API_KEY, WHOP_STANDARD_VARIANT }))
		if (v === undefined) delete process.env[k];
		else process.env[k] = v;
});

test("a pack is sold under the plans' product (its tax category), without pay-later", async () => {
	process.env.WHOP_API_KEY = "test";
	process.env.WHOP_STANDARD_VARIANT = "plan_standard";
	let sent: { variant?: Record<string, unknown> } = {};
	globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
		const url = String(input instanceof Request ? input.url : input);
		if (url.includes("/variants/plan_standard"))
			return Response.json({ id: "plan_standard", product: { id: "prod_1" } });
		sent = JSON.parse(String(init?.body));
		return Response.json({ purchase_url: "https://whop.test/pay" });
	}) as typeof fetch;

	expect(await whop.checkout("u", "pack")).toBe("https://whop.test/pay");
	expect(sent.variant).toMatchObject({
		product_id: "prod_1",
		payment_method_configuration: {
			disabled: expect.arrayContaining(["klarna", "sezzle"]),
		},
	});
});

test("the pack's own Whop membership is never read as a plan", async () => {
	const metadata = { userId: "u", item: "pack" };
	const pack = { variant_id: "plan_pack", metadata };
	process.env.WHOP_API_KEY = "test";
	globalThis.fetch = (async () =>
		Response.json({ id: "mem_1", ...pack })) as unknown as typeof fetch;
	const [m] = await whopEvents("membership.activated", { id: "mem_1" });
	expect(m).toMatchObject({ type: "subscription", plan: undefined });
	const paid = {
		id: "pay_1",
		membership_id: "mem_1",
		usd_total: 11.5,
		...pack,
	};
	expect(await whopEvents("payment.succeeded", paid)).toMatchObject([
		{ type: "paid", item: "pack", subscriptionId: undefined, cents: 1150 },
	]);
});

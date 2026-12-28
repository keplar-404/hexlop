import { afterEach, expect, test } from "bun:test";
import { whop } from "../src/billing/providers/whop";
import { whopEvents } from "../src/billing/providers/whop-events";

const real = globalThis.fetch;
const key = process.env.WHOP_API_KEY;
afterEach(() => {
	globalThis.fetch = real;
	if (key === undefined) delete process.env.WHOP_API_KEY;
	else process.env.WHOP_API_KEY = key;
});

test("cancelling again is fine once it has ended, and an error while it still runs", async () => {
	process.env.WHOP_API_KEY = "test";
	let status = "canceled";
	globalThis.fetch = (async (input: RequestInfo | URL) =>
		String(input instanceof Request ? input.url : input).includes("cancel")
			? Response.json({ error: "refused" }, { status: 400 })
			: Response.json({ id: "mem_1", status })) as typeof fetch;
	await whop.cancelNow("mem_1");
	status = "active";
	await expect(whop.cancelNow("mem_1")).rejects.toThrow();
});

test("a switch Whop answers OK to but doesn't keep is an error", async () => {
	process.env.WHOP_API_KEY = "test";
	process.env.WHOP_STARTER_VARIANT ??= "plan_starter";
	let kept: string | null = process.env.WHOP_STARTER_VARIANT;
	globalThis.fetch = (async () =>
		Response.json({
			id: "mem_1",
			status: "active",
			scheduled_variant_id: kept,
		})) as unknown as typeof fetch;
	expect((await whop.scheduleChange("mem_1", "starter")).scheduledPlan).toBe(
		"starter",
	);
	kept = null;
	await expect(whop.scheduleChange("mem_1", "starter")).rejects.toThrow();
});

test("a late message about an ended plan can't bring it back", async () => {
	process.env.WHOP_API_KEY = "test";
	globalThis.fetch = (async () =>
		Response.json({
			id: "mem_old",
			status: "canceled",
		})) as unknown as typeof fetch;
	for (const type of [
		"membership.activated",
		"membership.updated",
		"membership.deactivated",
		"membership.cancel_at_period_end_changed",
	])
		expect(
			await whopEvents(type, { id: "mem_old", status: "active" }),
		).toMatchObject([{ subscriptionId: "mem_old", active: false }]);
});

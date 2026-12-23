import { expect, test } from "bun:test";
import { stopped } from "../agent/lib/credits";

test("our models need credits; an own key needs a paid plan", async () => {
	const never = () => Promise.reject(new Error("plan read"));
	for (const out of [true, false]) {
		const t = { payer: "u", out };
		expect(await stopped(t, false, never)).toBe(out);
		expect(await stopped(t, true, async () => "starter")).toBe(false);
		// Bought credits without a plan don't cover an own key.
		expect(await stopped(t, true, async () => "basic")).toBe(true);
	}
});

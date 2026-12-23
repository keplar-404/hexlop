import { expect, test } from "bun:test";
import { canUse, PLAN_SIZE, perMinOf, SIZES } from "./computer-sizes";
import { PAID, PLANS } from "./credits";

// A new size or price must keep the margin: the cheapest credit sold (after ~3.3% fees) vs E2B's price.
test("every size sells for at least 1.8x what E2B charges", () => {
	const credit = Math.min(
		...PAID.map((p) => PLANS[p].price / PLANS[p].credits),
	);
	for (const s of Object.values(SIZES)) {
		const cost = 60 * (s.cpu * 0.000014 + s.gb * 0.0000045);
		expect((s.perMin * credit * 0.967) / cost).toBeGreaterThan(1.8);
	}
});

test("a run is priced by the size it ran at; an unknown one as 4 CPU, 8 GB", () => {
	expect(perMinOf(8, 8192)).toBe(25);
	expect(perMinOf(2, 4096)).toBe(8);
	expect(perMinOf()).toBe(15);
});

test("a plan gets its size and smaller ones, never bigger", () => {
	expect(canUse("starter", "2x4")).toBe(true);
	expect(canUse("starter", "6x8")).toBe(false);
	expect(canUse("standard", "8x8")).toBe(false);
	expect(canUse("premium", PLAN_SIZE.premium)).toBe(true);
});

import { expect, test } from "bun:test";
import { models } from "../src/models-list";
import { levelsOf } from "./levels";

test("a model gets exactly the levels OpenRouter lists, weakest first", () => {
	expect(
		levelsOf({
			supported_efforts: ["max", "xhigh", "high", "low", "none", "new-one"],
			default_effort: "low",
		}),
	).toEqual({
		efforts: ["none", "low", "high", "xhigh", "max"],
		defaultEffort: "low",
	});
	expect(levelsOf(null)).toEqual({ efforts: [] });
});

test("it never starts on Extra high or Max, which cost much more", () => {
	const r = { supported_efforts: ["max", "high", "low"] };
	expect(levelsOf({ ...r, default_effort: "max" }).defaultEffort).toBe("high");
	for (const m of models) {
		expect(["xhigh", "max"]).not.toContain(m.defaultEffort as string);
		if (m.efforts.length) expect(m.efforts).toContain(m.defaultEffort as never);
	}
});

test("without a list: on or off, and no Off when it always thinks", () => {
	expect(levelsOf({ mandatory: false }).efforts).toEqual(["none", "medium"]);
	expect(levelsOf({ mandatory: true }).efforts).toEqual(["medium"]);
	expect(levelsOf({ default_enabled: false }).defaultEffort).toBe("none");
	expect(levelsOf({ supports_max_tokens: true }).efforts).toEqual([
		"none",
		"low",
		"medium",
		"high",
	]);
});

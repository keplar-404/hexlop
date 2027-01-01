import { expect, test } from "bun:test";
import { modelStops, toolStops } from "../agent/lib/credits";

const [left, none] = [false, true].map((out) => ({ payer: "u", out }));

test("our models need credits; an own key always runs", () => {
	expect([modelStops(left, false), modelStops(none, false)]).toEqual([
		false,
		true,
	]);
	expect([modelStops(left, true), modelStops(none, true)]).toEqual([
		false,
		false,
	]);
});

test("without credits, what we pay for stops and the rest goes on", () => {
	const paid = [
		"web_search",
		"search_files",
		"use_connector",
		"apps__COMPOSIO_MULTI_EXECUTE_TOOL",
	];
	for (const name of paid) {
		expect(toolStops(none, name, {})).toBe(true);
		expect(toolStops(left, name, {})).toBe(false);
	}
	for (const name of ["time", "calculate", "read_document"])
		expect(toolStops(none, name, {})).toBe(false);
});

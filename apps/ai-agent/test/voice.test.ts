import { expect, test } from "bun:test";
import { offInCall } from "../agent/lib/voice/call";
import { FRAME, newEars } from "../agent/lib/voice/ears";
import { promisesToCheck, saysGoodbye } from "../agent/lib/voice/prompt";

test("the computer is on to join a call and off once people talk; the owner's apps are always off", () => {
	for (const t of ["browser", "app", "computer_shell"]) {
		expect(offInCall(t, "joining")).toBe(false);
		expect(offInCall(t, "talking")).toBe(true);
	}
	for (const stage of ["joining", "talking"] as const) {
		for (const t of ["voice", "web_search"])
			expect(offInCall(t, stage)).toBe(false);
		for (const t of [
			"apps__COMPOSIO_MULTI_EXECUTE_TOOL",
			"use_connector",
			"share_file",
			"extract_assets",
			"routine",
			"agent",
			"added_tomorrow",
		])
			expect(offInCall(t, stage)).toBe(true);
	}
});

// 0.1 s of a tone at this loudness.
const tone = (level: number) => {
	const b = Buffer.alloc(FRAME);
	for (let i = 0; i < FRAME; i += 2) b.writeInt16LE(i % 4 ? level : -level, i);
	return b;
};
const run = (levels: number[]) => {
	const ears = newEars();
	return levels.map((l) => ears(tone(l)));
};
const times = (n: number, level: number) => Array<number>(n).fill(level);

test("a sentence ends after a pause, not at a breath, and a click is nothing", () => {
	const said = run([
		...times(5, 10),
		...times(10, 3000),
		...times(3, 10),
		...times(10, 3000),
		...times(6, 10),
	]);
	expect(said.filter((s) => s.said)).toHaveLength(1);
	expect(said.at(-1)?.said).toBeDefined();
	expect(run([10, 10, 3000, ...times(10, 10)]).some((s) => s.said)).toBe(false);
});

test("after a word or two it waits longer: they may still be thinking", () => {
	const just = [...times(5, 10), ...times(6, 3000)];
	expect(run([...just, ...times(11, 10)]).some((s) => s.said)).toBe(false);
	expect(run([...just, ...times(12, 10)]).at(-1)?.said).toBeDefined();
});

test("steady noise stops counting as speech", () => {
	const hum = run(times(400, 800));
	expect(hum.slice(150).some((s) => s.talking)).toBe(false);
});

test("a promise to check starts a search, a goodbye ends the call", () => {
	expect(promisesToCheck("I’ll check the domain cost right now.")).toBe(true);
	expect(promisesToCheck("What should the website do?")).toBe(false);
	expect(saysGoodbye("Thank you, and goodbye!")).toBe(true);
	expect(saysGoodbye("Before we say goodbye, what is the budget?")).toBe(false);
});

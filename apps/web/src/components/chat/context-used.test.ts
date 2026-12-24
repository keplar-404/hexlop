import { expect, test } from "bun:test";
import { contextUsed } from "./context-used";

type Runs = Parameters<typeof contextUsed>[0];
const run = (
	turnId: string | undefined,
	inputTokens: number,
	outputTokens: number,
) => ({ turnId, usage: { inputTokens, outputTokens } }) as Runs[number];
const turn = "t";

// Numbers from a real chat: the next prompts were 36,825 and, after /compact, 13,110 tokens.
test("counts the last prompt and its reply", () => {
	const all = [run(turn, 11_887, 273), run(turn, 36_311, 508)];
	expect(contextUsed(all)).toBe(36_819);
	// A call still running has no usage yet: the last known size stays.
	expect(contextUsed([...all, { turnId: turn } as Runs[number]])).toBe(36_819);
});

test("after a compaction: the summary, not the run that wrote it", () => {
	const all = [
		run(turn, 11_887, 273),
		run(turn, 37_665, 65),
		run(undefined, 9_114, 1_177),
	];
	expect(contextUsed(all)).toBe(13_064);
});

test("a new chat is empty", () => {
	expect(contextUsed([])).toBe(0);
});

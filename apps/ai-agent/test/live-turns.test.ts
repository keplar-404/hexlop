import { expect, test } from "bun:test";
import { newTurns } from "../agent/lib/voice/live-turns";

const at = () => {
	let time = 0;
	const turns = newTurns(() => time);
	return { turns, wait: (s: number) => (time += s * 1000) };
};

test("their words without any answer: stuck after 15 s", () => {
	const { turns, wait } = at();
	turns.hears(true);
	turns.hears(false);
	turns.theySaid();
	wait(14);
	expect(turns.stuck()).toBe(false);
	wait(2);
	expect(turns.stuck()).toBe(true);
});

test("words written down after the answer don't wait for another one", () => {
	const { turns, wait } = at();
	turns.hears(true);
	turns.answers();
	// Still the same sentence for our ears: they wait longer for the pause.
	turns.hears(true);
	turns.done();
	turns.theySaid();
	wait(30);
	expect(turns.stuck()).toBe(false);
	expect(turns.busy()).toBe(false);
});

test("a click, or work begun without a word, isn't stuck", () => {
	const { turns, wait } = at();
	turns.theySpeak();
	wait(20);
	expect(turns.stuck()).toBe(false);
	turns.works();
	turns.theySaid();
	wait(20);
	expect(turns.stuck()).toBe(false);
});

import { expect, test } from "bun:test";
import { inEnglish } from "../agent/lib/voice/fillers";
import type { Line } from "../agent/lib/voice/prompt";

const said = (...texts: string[]): Line[] =>
	texts.map((text) => ({ who: "you", text }));

test("the English fillers are kept for calls held in English", () => {
	expect(
		inEnglish(said("Hi, I'm Keplar. What is the plan for the site?")),
	).toBe(true);
	expect(inEnglish(said("ভালো আছি, ধন্যবাদ। আপনি কেমন আছেন?"))).toBe(false);
	expect(inEnglish(said("Hola, soy Keplar. ¿Qué fotos tienes?"))).toBe(false);
	// It greeted in English, then they went on in Bengali.
	expect(
		inEnglish(said("What is the plan for you?", "ভালো আছি।", "ঠিক আছে।")),
	).toBe(false);
	expect(inEnglish([])).toBe(false);
});

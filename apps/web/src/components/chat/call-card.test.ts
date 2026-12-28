import { expect, test } from "bun:test";
import { callOf } from "./call-card";

test("a finished call is a card, anything else stays text", () => {
	expect(callOf("Voice call · 2:05\n\nMe: Hi\nYou: Hello")).toEqual({
		lasted: "2:05",
		words: "Me: Hi\nYou: Hello",
	});
	for (const text of ["Voice call · 2:05", "From our voice call: a file", ""])
		expect(callOf(text)).toBeNull();
});

import { expect, test } from "bun:test";
import { anyWord, codesOf } from "./library-search";

test("whatever is typed becomes plain quoted words", () => {
	expect(anyWord("Who's INV-2024? who")).toBe("'who' | 's' | 'inv' | '2024'");
	expect(anyWord("') | drop & !:*")).toBe("'drop'");
	expect(anyWord("東京 Umsatz über")).toBe("'東京' | 'umsatz' | 'über'");
	expect(anyWord("?!")).toBe("");
});

test("only words with a digit are looked up as they are written", () => {
	expect(codesOf("What does (INV-7694) cost, 1,847.50 or HX-620?")).toEqual([
		"INV-7694",
		"1,847.50",
		"HX-620",
	]);
	expect(codesOf("What did the board decide?")).toEqual([]);
});

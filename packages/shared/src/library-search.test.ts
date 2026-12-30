import { expect, test } from "bun:test";
import { anyWord } from "./library-search";

test("whatever is typed becomes plain quoted words", () => {
	expect(anyWord("Who's INV-2024? who")).toBe("'who' | 's' | 'inv' | '2024'");
	expect(anyWord("') | drop & !:*")).toBe("'drop'");
	expect(anyWord("東京 Umsatz über")).toBe("'東京' | 'umsatz' | 'über'");
	expect(anyWord("?!")).toBe("");
});

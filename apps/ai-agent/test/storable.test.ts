import { expect, test } from "bun:test";
import { storable } from "../agent/lib/storable";

test("what Postgres refuses is taken out, everything else stays", () => {
	const cut = "😀".slice(0, 1);
	expect(
		storable({ out: "a\0b", list: [`x${cut}`, 1, null], ["k\0"]: "😀" }),
	).toEqual({ out: "ab", list: ["x", 1, null], k: "😀" } as never);
	// The text \u0000 somebody typed is not the character.
	const typed = { code: "\\u0000", n: 1.5 };
	expect(storable(typed)).toEqual(typed);
	expect(storable(null)).toBeNull();
});

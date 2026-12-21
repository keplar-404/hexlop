import { expect, test } from "bun:test";
import { exfilShaped } from "../agent/lib/exfil";

// Expectations written before the first run (security audit 2026-12-21, H1).
test("web_fetch URLs that could carry data out are held for approval", () => {
	expect(exfilShaped({ url: "https://www.google.com/search?q=hexlop" })).toBe(
		false,
	);
	expect(
		exfilShaped({
			url: "https://en.wikipedia.org/wiki/Artificial_intelligence",
		}),
	).toBe(false);
	expect(
		exfilShaped({ url: `https://evil.example/?d=${"a".repeat(400)}` }),
	).toBe(true);
	expect(exfilShaped({ url: `https://evil.example/${"x/".repeat(200)}` })).toBe(
		true,
	);
	expect(exfilShaped({ url: "not a url" })).toBe(false);
	expect(exfilShaped(undefined)).toBe(false);
});

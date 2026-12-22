import { expect, test } from "bun:test";
import { mediaCredits, tokenCredits } from "./credit-prices";
import { VOICE_MARKUP } from "./credits";
import { utc } from "./time";

test("zone-less timestamps from Postgres are UTC", () => {
	expect(utc("2027-01-15 06:56:34.2").toISOString()).toBe(
		"2027-01-15T06:56:34.200Z",
	);
	expect(utc("2027-01-15T06:56:34Z").toISOString()).toBe(
		"2027-01-15T06:56:34.000Z",
	);
});

test("tokens cost model price × 1.25 per $0.001; own keys and free models cost 0", () => {
	const m = "anthropic/claude-sonnet-5.5"; // $2 in, $10 out, $0.10 cached per M
	expect(tokenCredits(m, { inputTokens: 1_000_000 })).toBeCloseTo(2500);
	expect(tokenCredits(m, { outputTokens: 1_000_000 })).toBeCloseTo(12_500);
	// Cached input is part of inputTokens and priced at the cached rate only.
	expect(
		tokenCredits(m, { inputTokens: 1_000_000, cacheReadTokens: 1_000_000 }),
	).toBeCloseTo(125);
	expect(tokenCredits("openrouter/free", { inputTokens: 1e6 })).toBe(0);
	expect(tokenCredits("byok:openai/gpt-4o", { inputTokens: 1e6 })).toBe(0);
});

test("media costs whole credits at 1.5x; free calls cost 0", () => {
	expect(mediaCredits(0.08)).toBe(120);
	expect(mediaCredits(0.0000035)).toBe(1);
	expect(mediaCredits(0)).toBe(0);
	expect(mediaCredits(0.003, VOICE_MARKUP)).toBe(3);
});

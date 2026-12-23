import { expect, test } from "bun:test";
import { mediaCredits, tokenCredits } from "./credit-prices";
import { PACK, PAID, PLANS, VOICE_MARKUP } from "./credits";
import { utc } from "./time";
import { fitVideo } from "./video-fit";

test("zone-less timestamps from Postgres are UTC", () => {
	expect(utc("2027-01-15 06:56:34.2").toISOString()).toBe(
		"2027-01-15T06:56:34.200Z",
	);
	expect(utc("2027-01-15T06:56:34Z").toISOString()).toBe(
		"2027-01-15T06:56:34.000Z",
	);
});

test("a plan gives more credits per dollar than the pack, a bigger plan more still", () => {
	const rates = [PACK, ...PAID.map((p) => PLANS[p])].map(
		(x) => x.credits / x.price,
	);
	expect(rates).toEqual([...new Set(rates)].sort((a, b) => a - b));
});

test("tokens cost model price × 2 per $0.001; own keys cost 0", () => {
	const m = "anthropic/claude-sonnet-5.5"; // $2 in, $10 out, $0.10 cached per M
	expect(tokenCredits(m, { inputTokens: 1_000_000 })).toBeCloseTo(4000);
	expect(tokenCredits(m, { outputTokens: 1_000_000 })).toBeCloseTo(20_000);
	// Cached input is part of inputTokens and priced at the cached rate only.
	expect(
		tokenCredits(m, { inputTokens: 1_000_000, cacheReadTokens: 1_000_000 }),
	).toBeCloseTo(200);
	expect(
		tokenCredits("byok:openrouter/openrouter/free", { inputTokens: 1e6 }),
	).toBe(0);
	expect(tokenCredits("byok:openai/gpt-4o", { inputTokens: 1e6 })).toBe(0);
	// The provider's reported cost wins (a fallback host may price differently); own keys stay free.
	expect(tokenCredits(m, { inputTokens: 1e6, costUsd: 3 })).toBeCloseTo(6000);
	expect(tokenCredits("byok:openai/gpt-4o", { costUsd: 3 })).toBe(0);
});

test("media costs whole credits at 2x; free calls cost 0", () => {
	expect(mediaCredits(0.08)).toBe(160);
	expect(mediaCredits(0.0000035)).toBe(1);
	expect(mediaCredits(0)).toBe(0);
	expect(mediaCredits(0.003, VOICE_MARKUP)).toBe(6);
});

test("video requests move to a size the model makes", () => {
	const ask: Parameters<typeof fitVideo>[1] = {
		seconds: 5,
		resolution: "480p",
		aspectRatio: "1:1",
	};
	expect(fitVideo("google/veo-3.1-lite", ask)).toEqual({
		seconds: 4,
		resolution: "720p",
		aspectRatio: "16:9",
	});
	expect(
		fitVideo("bytedance/seedance-2.0-mini", {
			...ask,
			seconds: 2,
			resolution: "1080p",
		} as typeof ask),
	).toEqual({ seconds: 4, resolution: "720p", aspectRatio: "1:1" });
	expect(fitVideo("alibaba/wan-3.0", ask)).toBe(ask);
});

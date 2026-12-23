import { expect, test } from "bun:test";
import {
	defaultModelId,
	findModel,
	isImageModelId,
	isPlatformImageId,
	pickEffort,
	pickMediaModel,
	visionModels,
} from "./models";
import { models } from "./models-list";
import { parseMediaRef } from "./provider-media";
import { parseRef } from "./provider-refs";

test("unknown model falls back to the default", () => {
	expect(findModel("openai/some-expensive-model").id).toBe(defaultModelId);
	expect(findModel(undefined).id).toBe(defaultModelId);
});

test("every model has a real context window", () => {
	expect(findModel(defaultModelId).contextWindow).toBe(1_000_000);
	expect(findModel("anthropic/claude-sonnet-5.5").contextWindow).toBe(
		1_000_000,
	);
});

test("our key never runs a free model; the user's own key may", () => {
	for (const m of [...models, ...visionModels])
		expect(m.id).not.toMatch(/:free$|^openrouter\/free$/);
	for (const m of models) expect(m.price[0] + m.price[1]).toBeGreaterThan(0);
	// A saved pick of a removed model moves to the default.
	expect(findModel("z-ai/glm-5.3:free").id).toBe(defaultModelId);
	expect(isPlatformImageId("recraft/recraft-v4.1-flash-v2:free")).toBe(false);
	expect(isPlatformImageId("google/gemini-3.1-flash-image")).toBe(true);
	const own = "byok:openrouter/recraft/recraft-v4.1-flash-v2:free";
	expect(parseMediaRef("image", own)?.model).toBe(own.slice(16));
	expect(parseRef("byok:openrouter/z-ai/glm-5.3:free")).toBeTruthy();
});

test("effort must be one the model supports", () => {
	const sonnet = findModel("anthropic/claude-sonnet-5.5");
	expect(pickEffort(sonnet, "low")).toBe("low");
	expect(pickEffort(sonnet, "max")).toBe(sonnet.defaultEffort);
	expect(pickEffort(sonnet, "none")).toBe(sonnet.defaultEffort);
	expect(pickEffort(findModel("byok-or-gone"), "none")).toBe("none");
});

test("media tools only use allowlisted models, the default first", () => {
	const nanoBanana = "google/gemini-3.1-flash-image";
	expect(pickMediaModel("image").id).toBe(nanoBanana);
	expect(pickMediaModel("image", "openai/something-expensive").id).toBe(
		nanoBanana,
	);
	expect(pickMediaModel("image", "bytedance-seed/seedream-5-5").id).toBe(
		"bytedance-seed/seedream-5-5",
	);
});

test("image model ids: OpenRouter's shape only", () => {
	expect(isImageModelId("google/gemini-3.1-flash-image")).toBe(true);
	expect(isImageModelId("recraft/recraft-v4.1-flash-v2:free")).toBe(true);
	expect(isImageModelId("gemini")).toBe(false);
	expect(isImageModelId("a/b/c")).toBe(false);
	expect(isImageModelId('google/x"}')).toBe(false);
	expect(isImageModelId(42)).toBe(false);
});

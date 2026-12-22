import { z } from "zod";
import { models } from "./models-list";

// shortcut: static list, fetch the OpenRouter catalog if it must stay live.

export type Effort = "none" | "minimal" | "low" | "medium" | "high" | "xhigh";

export type ModelOption = {
	id: string;
	name: string;
	description: string;
	provider: string;
	via: string;
	/** OpenRouter provider slug the calls are pinned to; its display name. */
	endpoint?: string;
	host?: string;
	efforts: Effort[];
	defaultEffort?: Effort;
	contextWindow: number;
	vision?: false;
	pdf?: false;
	flagship?: true;
	/** Required: USD per million tokens (input, output, cached input), from OpenRouter. Free models: [0, 0, 0]. */
	price: [number, number, number];
};
export const defaultModelId = models[0].id;

export const visionModels = [
	{ id: "nvidia/nemotron-3.5-super-vl:free", name: "Nemotron 3.5 VL (free)" },
	{ id: "google/gemma-4-31b-it:free", name: "Gemma 4 31B (free)" },
	{ id: "google/gemma-4-26b-a4b-it:free", name: "Gemma 4 26B (free)" },
	{
		id: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
		name: "Nemotron 3 Nano Omni (free)",
	},
	{ id: "openai/gpt-6-luna", name: "GPT-6 Luna" },
	{ id: "google/gemini-3.8-flash", name: "Gemini 3.8 Flash" },
];
export const findVisionModel = (id: unknown) =>
	visionModels.find((m) => m.id === id) ?? visionModels[0];

export function findModel(id: unknown): ModelOption {
	return models.find((m) => m.id === id) ?? models[0];
}

export function pickEffort(
	model: ModelOption,
	effort: unknown,
): Effort | undefined {
	return model.efforts.find((e) => e === effort) ?? model.defaultEffort;
}

// `price`: USD from OpenRouter, per image, per character (speech), per second
// (transcribe; video by resolution) or per song (music). Credits: credits.ts mediaCredits.
export const mediaModels = {
	image: [
		// Nano Banana 2: $60/M image tokens, ~1.3K tokens a 1K image.
		{ id: "google/gemini-3.1-flash-image", price: 0.08 },
		{ id: "bytedance-seed/seedream-5-5", price: 0.03 },
	],
	// The free HeyGen voice returns raw PCM, which browsers can't play.
	speech: [
		{
			id: "mistralai/voxtral-mini-tts-3-0",
			voice: "en_paul_neutral",
			price: 0.000013,
		},
	],
	transcribe: [{ id: "nvidia/nemotron-3.5-transcribe", price: 0.0000167 }],
	video: [
		{
			id: "alibaba/wan-3.0",
			name: "Wan 3.0",
			price: { "480p": 0.05, "720p": 0.1, "1080p": 0.2 },
		},
		// Priced per video token: ~10K/20K/50K tokens a second.
		{
			id: "bytedance/seedance-2.0-mini",
			name: "Seedance 2.0 Mini",
			price: { "480p": 0.035, "720p": 0.08, "1080p": 0.17 },
		},
		{
			id: "google/veo-3.1-lite",
			name: "Veo 3.1 Lite",
			price: { "480p": 0.05, "720p": 0.05, "1080p": 0.08 },
		},
		{
			id: "x-ai/grok-imagine-video-1.5-lite",
			name: "Grok Imagine Video Lite",
			price: { "480p": 0.02, "720p": 0.03, "1080p": 0.14 },
		},
		// Newer (OpenRouter, 2026-12-22): per-second prices, all three resolutions, 2–15 s.
		{
			id: "x-ai/grok-imagine-video-1.5",
			name: "Grok Imagine Video 1.5",
			price: { "480p": 0.08, "720p": 0.14, "1080p": 0.25 },
		},
		{
			id: "alibaba/happywan",
			name: "HappyWan",
			price: { "480p": 0.05, "720p": 0.1, "1080p": 0.2 },
		},
		{
			id: "alibaba/happywan-prime",
			name: "HappyWan Prime",
			price: { "480p": 0.068, "720p": 0.14, "1080p": 0.28 },
		},
		{
			id: "alibaba/wan-3.0-prime",
			name: "Wan 3.0 Prime",
			price: { "480p": 0.068, "720p": 0.14, "1080p": 0.28 },
		},
	],
	music: [
		{ id: "google/lyria-3-clip-preview", price: 0.04 },
		{ id: "google/lyria-3-pro-preview", price: 0.08 },
	],
};

// USD for one image: listed models their price, free ones 0, any other the dearest listed price
// (shortcut: a flat ceiling, real per-model prices if image use grows).
export const imagePrice = (id: string) =>
	id.endsWith(":free")
		? 0
		: (mediaModels.image.find((m) => m.id === id)?.price ??
			Math.max(...mediaModels.image.map((m) => m.price)));

// Only priced models: the price list sets what the user pays, so no other id is accepted.
export const videoModelId = z.enum(
	mediaModels.video.map((m) => m.id) as [string, ...string[]],
);

export const isImageModelId = (v: unknown): v is string =>
	typeof v === "string" && /^[a-z0-9-]+\/[a-z0-9.:-]{1,100}$/i.test(v);

export function pickMediaModel<K extends keyof typeof mediaModels>(
	kind: K,
	id?: string,
): (typeof mediaModels)[K][number] {
	const list: readonly (typeof mediaModels)[K][number][] = mediaModels[kind];
	return list.find((m) => m.id === id) ?? list[0];
}

import { z } from "zod";

// shortcut: static list, fetch the OpenRouter catalog if it must stay live.

export type Effort = "none" | "minimal" | "low" | "medium" | "high" | "xhigh";

export type ModelOption = {
	id: string;
	name: string;
	description: string;
	provider: string;
	via: string;
	efforts: Effort[];
	defaultEffort?: Effort;
	contextWindow: number;
	vision?: false;
	pdf?: false;
	flagship?: true;
	/** Required: USD per million tokens (input, output, cached input), from OpenRouter. Free models: [0, 0, 0]. */
	price: [number, number, number];
};

export const models: ModelOption[] = [
	{
		id: "openrouter/free",
		price: [0, 0, 0],
		// Routes to smaller models too: stay conservative.
		contextWindow: 128_000,
		name: "Free router",
		description: "Picks a free model for each message",
		provider: "OpenRouter",
		via: "OpenRouter",
		efforts: [],
		// It may pick a text-only or rate-limited model: the vision picker's model reads images.
		vision: false,
	},
	// Free models that take tools (OpenRouter catalog, 2026-12-22). Free tiers are rate-limited upstream.
	{
		id: "z-ai/glm-5.3:free",
		price: [0, 0, 0],
		contextWindow: 1_048_576,
		name: "GLM 5.3 (free)",
		description: "Free reasoning model, text only",
		provider: "Z.ai",
		via: "OpenRouter",
		efforts: [],
		vision: false,
	},
	{
		id: "nvidia/nemotron-3-ultra-550b-a55b:free",
		price: [0, 0, 0],
		contextWindow: 1_000_000,
		name: "Nemotron 3 Ultra (free)",
		description: "Free large model, text only",
		provider: "NVIDIA",
		via: "OpenRouter",
		efforts: [],
		vision: false,
	},
	{
		id: "prime-intellect/intellect-4:free",
		price: [0, 0, 0],
		contextWindow: 1_048_576,
		name: "INTELLECT-4 (free)",
		description: "Free open model, text only",
		provider: "Prime Intellect",
		via: "OpenRouter",
		efforts: [],
		vision: false,
	},
	{
		id: "google/gemma-4-31b-it:free",
		price: [0, 0, 0],
		contextWindow: 262_144,
		name: "Gemma 4 31B (free)",
		description: "Free model that reads images",
		provider: "Google",
		via: "OpenRouter",
		efforts: [],
	},
	{
		id: "nvidia/nemotron-3.5-super-vl:free",
		price: [0, 0, 0],
		contextWindow: 1_000_000,
		name: "Nemotron 3.5 VL (free)",
		description: "Free model that reads images",
		provider: "NVIDIA",
		via: "OpenRouter",
		efforts: [],
	},
	{
		id: "anthropic/claude-sonnet-5.5",
		price: [2, 10, 0.1],
		contextWindow: 1_000_000,
		name: "Claude Sonnet 5.5",
		description: "Strong all-rounder for agents and code",
		provider: "Anthropic",
		via: "OpenRouter",
		efforts: ["low", "medium", "high", "xhigh"],
		defaultEffort: "high",
		flagship: true,
	},
	{
		id: "anthropic/claude-haiku-5.5",
		price: [0.1, 0.5, 0.01],
		contextWindow: 1_000_000,
		name: "Claude Haiku 5.5",
		description: "Quick and light, good for everyday tasks",
		provider: "Anthropic",
		via: "OpenRouter",
		efforts: ["none", "low", "medium", "high", "xhigh"],
		defaultEffort: "medium",
	},
	{
		id: "openai/gpt-6.1-sol",
		price: [2, 10, 0.1],
		contextWindow: 1_050_000,
		name: "GPT-6.1 Sol",
		description: "Deep reasoning for hard problems",
		provider: "OpenAI",
		via: "OpenRouter",
		efforts: ["low", "medium", "high", "xhigh"],
		defaultEffort: "medium",
	},
	{
		id: "openai/gpt-6-luna",
		price: [0.1, 0.5, 0.01],
		contextWindow: 1_050_000,
		name: "GPT-6 Luna",
		description: "Fast, focused answers",
		provider: "OpenAI",
		via: "OpenRouter",
		efforts: ["none", "low", "medium", "high", "xhigh"],
		defaultEffort: "medium",
	},
	{
		id: "google/gemini-3.8-flash",
		price: [0.825, 4.125, 0.083],
		contextWindow: 1_048_576,
		name: "Gemini 3.8 Flash",
		description: "Fast with a huge context window",
		provider: "Google",
		via: "OpenRouter",
		efforts: ["low", "medium", "high"],
		defaultEffort: "medium",
	},
	{
		id: "z-ai/glm-5.3-prime",
		price: [1.68, 5.28, 0.336],
		contextWindow: 1_000_000,
		name: "GLM 5.3 Prime",
		description: "Text-only reasoning model",
		provider: "Z.ai",
		via: "OpenRouter",
		efforts: ["low", "high"],
		defaultEffort: "high",
		vision: false,
	},
	{
		id: "deepseek/deepseek-v4.1-flash",
		price: [0.05, 0.48, 0.018],
		contextWindow: 1_048_576,
		name: "DeepSeek V4.1 Flash",
		description: "Low-cost reasoning and code",
		provider: "DeepSeek",
		via: "OpenRouter",
		efforts: ["none", "low", "high"],
		defaultEffort: "high",
	},
];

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
	],
	music: [
		{ id: "google/lyria-3-clip-preview", price: 0.04 },
		{ id: "google/lyria-3-pro-preview", price: 0.08 },
	],
};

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

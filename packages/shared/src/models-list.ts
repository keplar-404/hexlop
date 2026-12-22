import type { ModelOption } from "./models";
import catalog from "./models-catalog.json";

// Hand-picked: free models first (models[0] is the default), then ones with tuned efforts and copy.
const picked: ModelOption[] = [
	{
		// The default (models[0]): answered every tool-call test on 2026-12-22 and reads images.
		// The free router handed each message to a different model; the other free ones were rate-limited.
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

// The rest from OpenRouter per lab (bun scripts/sync-models.ts), each pinned to one provider.
// A hand-picked one takes its pinned provider, price and context from there too.
const synced = catalog as ModelOption[];
export const models: ModelOption[] = [
	...picked.map((m) => {
		const s = synced.find((c) => c.id === m.id);
		if (!s) return m;
		const { endpoint, host, price, contextWindow } = s;
		return { ...m, endpoint, host, price, contextWindow };
	}),
	...synced.filter((c) => !picked.some((m) => m.id === c.id)),
];

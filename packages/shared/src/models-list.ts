import type { ModelOption } from "./models";
import catalog from "./models-catalog.json";
import { modalModels } from "./models-modal";

// Hand-picked, with tuned efforts and copy. models[0] is the default.
const picked: ModelOption[] = [
	{
		// The default (models[0]): cheap, takes tools, reads images. No `:free` ids here: OpenRouter caps
		// those at 20 requests a minute for the whole account. Users can still run them on their own key.
		id: "anthropic/claude-haiku-5.5",
		price: [0.1, 0.5, 0.01],
		contextWindow: 1_000_000,
		name: "Claude Haiku 5.5",
		description: "Quick and light, good for everyday tasks",
		provider: "Anthropic",
		via: "OpenRouter",
		efforts: ["none", "low", "medium", "high", "xhigh", "max"],
		defaultEffort: "medium",
	},
	{
		id: "anthropic/claude-sonnet-5.5",
		price: [2, 10, 0.1],
		contextWindow: 1_000_000,
		name: "Claude Sonnet 5.5",
		description: "Strong all-rounder for agents and code",
		provider: "Anthropic",
		via: "OpenRouter",
		efforts: ["low", "medium", "high", "xhigh", "max"],
		defaultEffort: "high",
		flagship: true,
	},
	{
		id: "openai/gpt-6.1-sol",
		price: [2, 10, 0.1],
		contextWindow: 922_000,
		name: "GPT-6.1 Sol",
		description: "Deep reasoning for hard problems",
		provider: "OpenAI",
		via: "OpenRouter",
		efforts: ["low", "medium", "high", "xhigh", "max"],
		defaultEffort: "medium",
	},
	{
		id: "openai/gpt-6-luna",
		price: [0.1, 0.5, 0.01],
		contextWindow: 922_000,
		name: "GPT-6 Luna",
		description: "Fast, focused answers",
		provider: "OpenAI",
		via: "OpenRouter",
		efforts: ["none", "low", "medium", "high", "xhigh", "max"],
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
		efforts: ["low", "high", "max"],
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
		efforts: ["none", "low", "high", "max"],
		defaultEffort: "high",
	},
	{
		// Not in the synced list, which skips dated versions, so its provider is pinned here.
		id: "deepseek/deepseek-v4.1-flash-1214",
		endpoint: "deepinfra/fp8",
		host: "DeepInfra",
		price: [0.098, 0.294, 0.003],
		contextWindow: 1_048_576,
		name: "DeepSeek V4.1 Flash 1214",
		description: "The December 14 update: low-cost reasoning and code",
		provider: "DeepSeek",
		via: "OpenRouter",
		efforts: ["none", "low", "high", "max"],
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
	...modalModels,
];

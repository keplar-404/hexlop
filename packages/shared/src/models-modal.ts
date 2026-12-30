import type { ModelOption } from "./models";

// Open models Modal runs on its shared GPUs, paid per token (modal.com/docs/guide/model-api-pricing, 2026-12-30).
// `modal` is the name of our endpoint there: `modal endpoint create --shared --model <id without "modal/">`.
const via = {
	via: "Modal",
	host: "Modal",
	contextWindow: 1_048_576,
	// Not tested there: the vision model reads PDFs instead.
	pdf: false,
} as const;

export const modalModels: ModelOption[] = [
	{
		...via,
		id: "modal/deepseek-ai/DeepSeek-V4.1-Flash-1214",
		modal: "deepseek-v4-1-flash-1214",
		price: [0.25, 1, 0.005],
		name: "DeepSeek V4.1 Flash 1214 (Modal)",
		description: "Reasoning and code",
		provider: "DeepSeek",
		efforts: ["none", "low", "high", "xhigh", "max"],
		defaultEffort: "high",
	},
	{
		...via,
		id: "modal/nvidia/GLM-5.3-Flash-NVFP4",
		modal: "glm-5-3-flash-nvfp4",
		price: [0.15, 0.5, 0.03],
		name: "GLM 5.3 Flash (Modal)",
		description: "Code and agents at a low price",
		provider: "Z.ai",
		efforts: ["low", "high", "max"],
		defaultEffort: "high",
	},
	{
		...via,
		id: "modal/moonshotai/Kimi-K3.2-Flash",
		modal: "kimi-k3-2-flash",
		price: [0.3, 1.2, 0.006],
		name: "Kimi K3.2 Flash (Modal)",
		description: "Long agent work, always thinks",
		provider: "Moonshot AI",
		efforts: ["low", "medium", "high", "xhigh", "max"],
		defaultEffort: "medium",
	},
	{
		...via,
		id: "modal/Qwen/Qwen4-35B-A3B",
		modal: "qwen4-35b-a3b",
		price: [0.06, 0.36, 0.003],
		name: "Qwen4 35B (Modal)",
		description: "Small and the cheapest",
		provider: "Qwen",
		efforts: ["none", "low", "high", "xhigh"],
		defaultEffort: "low",
	},
];

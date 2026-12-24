// Run: cd packages/shared && bun scripts/sync-models.ts
// Our OpenRouter chat models per lab (src/models-catalog.json), each pinned to one provider.
import type { ModelOption } from "../src/models";

// Lab: OpenRouter author → name shown in the picker, and its own provider slug on OpenRouter.
const LABS: Record<string, { name: string; own?: string }> = {
	anthropic: { name: "Anthropic", own: "anthropic" },
	openai: { name: "OpenAI", own: "openai" },
	google: { name: "Google", own: "google-vertex" },
	"x-ai": { name: "xAI", own: "xai" },
	// Its own service trains on prompts, so our calls (NO_TRAINING) are refused there.
	deepseek: { name: "DeepSeek" },
	mistralai: { name: "Mistral", own: "mistral" },
	"z-ai": { name: "Z.ai", own: "z-ai" },
	moonshotai: { name: "Moonshot AI", own: "moonshotai" },
	qwen: { name: "Qwen", own: "alibaba" },
	minimax: { name: "MiniMax", own: "minimax" },
	"bytedance-seed": { name: "ByteDance Seed", own: "seed" },
	stepfun: { name: "StepFun", own: "stepfun" },
	"meta-llama": { name: "Meta" },
	nvidia: { name: "NVIDIA", own: "nvidia" },
};
const PER_LAB = 8;
// Not chat models, or special-purpose variants.
const SKIP = /:(batch|tee|free)$|-\d{4}$|nano-banana|cyber|legal|-exp$/;

type Model = {
	id: string;
	name: string;
	created: number;
	architecture: { input_modalities: string[]; output_modalities: string[] };
	supported_parameters?: string[];
};
type Endpoint = {
	tag: string;
	provider_name: string;
	status: number;
	uptime_last_30m: number | null;
	context_length: number;
	max_prompt_tokens?: number | null;
	supported_parameters?: string[];
	pricing: { prompt: string; completion: string; input_cache_read?: string };
};

const perM = (usd?: string) => Math.round(Number(usd ?? 0) * 1e9) / 1e3;
const get = async <T>(path: string) => {
	const r = await fetch(`https://openrouter.ai/api/v1/${path}`);
	if (!r.ok) throw new Error(`${path}: ${r.status}`);
	return ((await r.json()) as { data: T }).data;
};

// The lab's own endpoint when it serves the model, else the steadiest, then the cheapest.
function pick(endpoints: Endpoint[], own?: string) {
	const up = endpoints.filter(
		(e) => e.status === 0 && e.supported_parameters?.includes("tools"),
	);
	// Flex tiers queue requests, contributor tiers train on them: only when nothing else serves it.
	const plain = up.filter((e) => !/\/(flex|contributor|batch)\b/.test(e.tag));
	const ok = plain.length ? plain : up;
	const mine = ok.find((e) => own && e.tag.split("/")[0] === own);
	return (
		mine ??
		ok.sort(
			(a, b) =>
				(b.uptime_last_30m ?? 0) - (a.uptime_last_30m ?? 0) ||
				perM(a.pricing.completion) - perM(b.pricing.completion),
		)[0]
	);
}

function describe(m: Model, reasoning: boolean, out: number) {
	const cost = out < 1 ? "Low-cost" : out < 8 ? "Balanced" : "Top-tier";
	const kind = reasoning ? "reasoning model" : "model";
	const eyes = m.architecture.input_modalities.includes("image")
		? "that reads images"
		: "for text";
	return `${cost} ${kind} ${eyes}`;
}

const all = await get<Model[]>("models");
const out: ModelOption[] = [];
for (const [author, lab] of Object.entries(LABS)) {
	const candidates = all
		.filter(
			(m) =>
				m.id.split("/")[0] === author &&
				!SKIP.test(m.id) &&
				m.supported_parameters?.includes("tools") &&
				m.architecture.output_modalities.join() === "text",
		)
		.sort((a, b) => b.created - a.created);
	let n = 0;
	for (const m of candidates) {
		if (n === PER_LAB) break;
		const { endpoints } = await get<{ endpoints: Endpoint[] }>(
			`models/${m.id}/endpoints`,
		);
		const e = pick(endpoints, lab.own);
		if (!e) continue;
		const reasoning = !!m.supported_parameters?.includes("reasoning");
		const price: ModelOption["price"] = [
			perM(e.pricing.prompt),
			perM(e.pricing.completion),
			perM(e.pricing.input_cache_read),
		];
		out.push({
			id: m.id,
			name: m.name.includes(": ") ? m.name.split(": ")[1] : m.name,
			description: describe(m, reasoning, price[1]),
			provider: lab.name,
			via: "OpenRouter",
			endpoint: e.tag,
			host: e.provider_name,
			efforts: reasoning ? ["low", "medium", "high"] : [],
			...(reasoning ? { defaultEffort: "medium" as const } : {}),
			// Some take a smaller prompt than their window, which also holds the reply.
			contextWindow: Math.min(
				e.context_length,
				e.max_prompt_tokens ?? e.context_length,
			),
			...(m.architecture.input_modalities.includes("image")
				? {}
				: { vision: false as const }),
			price,
		});
		n++;
	}
	console.log(`${lab.name}: ${n}`);
}
const file = new URL("../src/models-catalog.json", import.meta.url);
await Bun.write(file, JSON.stringify(out));
Bun.spawnSync(["bunx", "biome", "format", "--write", Bun.fileURLToPath(file)]); // as CI expects
console.log(`${out.length} models`);

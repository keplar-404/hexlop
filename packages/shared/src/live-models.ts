// A provider's own, current model list, read with the user's key when they save it
// (models.dev lags the providers). Merged into the catalog by providerModels().

import { fillUrl } from "./provider-check";
import type { Config } from "./provider-fields";
import type { CatalogProvider } from "./providers";
import { publicFetch } from "./public-fetch";

// Base URLs of the SDK providers that have no `api` in the catalog.
const BASE: Record<string, string> = {
	"@ai-sdk/openai": "https://api.openai.com/v1",
	"@ai-sdk/anthropic": "https://api.anthropic.com/v1",
	"@ai-sdk/xai": "https://api.x.ai/v1",
	"@ai-sdk/mistral": "https://api.mistral.ai/v1",
	"@ai-sdk/groq": "https://api.groq.com/openai/v1",
	"@ai-sdk/cerebras": "https://api.cerebras.ai/v1",
	"@ai-sdk/togetherai": "https://api.together.xyz/v1",
	"@ai-sdk/deepinfra": "https://api.deepinfra.com/v1/openai",
	"@ai-sdk/cohere": "https://api.cohere.com/v1",
};

// ponytail: list endpoints don't say which models chat; drop the obvious non-chat ones by name.
const NOT_CHAT =
	/embed|whisper|tts|dall-?e|moderation|transcri|rerank|speech|audio|realtime|image|vision-preview|search-preview|davinci|babbage|guard|ocr|clip|flux|stable-diffusion|sdxl|video|music|lyria|veo|imagen|:batch$/i;
const ID = /^[\w.:@/-]{1,200}$/;
const MAX = 500;

// The provider's list request with the user's key, or null when it has none we can make.
function listRequest(
	p: CatalogProvider,
	secret: Record<string, string>,
	config: Config,
) {
	const key = secret.apiKey;
	if (!key || (p.kind !== "key" && p.kind !== "template")) return null;
	let url: string;
	let headers: Record<string, string> = { authorization: `Bearer ${key}` };
	if (p.npm === "@ai-sdk/google") {
		url =
			"https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000";
		headers = { "x-goog-api-key": key };
	} else {
		const base = p.api ? fillUrl(p.api, config) : BASE[p.npm];
		if (!base?.startsWith("https://")) return null;
		url = `${base.replace(/\/+$/, "")}/models`;
		if (p.npm === "@ai-sdk/anthropic")
			headers = { "x-api-key": key, "anthropic-version": "2023-06-01" };
		if (p.npm === "@ai-sdk/cohere") url += "?endpoint=chat&page_size=1000";
	}
	return { url, headers };
}

// Settings' Test button: does the provider accept this key? OpenRouter lists models for anyone,
// so its key is checked on /key. "unknown": no plain check for this kind (Bedrock, Vertex, Azure…).
export async function checkKey(
	p: CatalogProvider,
	secret: Record<string, string>,
	config: Config,
): Promise<"valid" | "invalid" | "unknown"> {
	const req = listRequest(p, secret, config);
	if (!req) return "unknown";
	const url =
		p.id === "openrouter" ? "https://openrouter.ai/api/v1/key" : req.url;
	const res = await publicFetch(url, {
		headers: req.headers,
		signal: AbortSignal.timeout(8_000),
	}).catch(() => null);
	if (!res) return "unknown";
	if (res.ok) return "valid";
	return res.status === 401 || res.status === 403 ? "invalid" : "unknown";
}

export async function liveModels(
	p: CatalogProvider,
	secret: Record<string, string>,
	config: Config,
): Promise<string[]> {
	const req = listRequest(p, secret, config);
	if (!req) return [];
	// The base URL is the user's: only public addresses, pinned at connect time (no SSRF).
	const res = await publicFetch(req.url, {
		headers: req.headers,
		signal: AbortSignal.timeout(8_000),
	});
	if (!res.ok) return [];
	const body = (await res.json()) as {
		data?: { id?: string; supported_parameters?: string[] }[];
		models?: {
			name?: string;
			supportedGenerationMethods?: string[];
		}[];
	};
	const ids = body.data
		? body.data
				// OpenRouter says which models take tools; the agent always sends them.
				.filter(
					(m) =>
						!m.supported_parameters || m.supported_parameters.includes("tools"),
				)
				.map((m) => m.id ?? "")
		: (body.models ?? [])
				.filter(
					(m) =>
						!m.supportedGenerationMethods ||
						m.supportedGenerationMethods.includes("generateContent"),
				)
				.map((m) => (m.name ?? "").replace(/^models\//, ""));
	return [...new Set(ids)]
		.filter((id) => ID.test(id) && !NOT_CHAT.test(id))
		.slice(0, MAX);
}

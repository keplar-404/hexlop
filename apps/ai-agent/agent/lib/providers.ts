// Credentials passed explicitly, else packages read the server's env.

import { fillUrl } from "@repo/shared/provider-check";
import type { Config } from "@repo/shared/provider-fields";
import {
	ADAPTED_NPM,
	type CatalogModel,
	type CatalogProvider,
} from "@repo/shared/providers";
import { publicFetch } from "@repo/shared/public-fetch";
import type { LanguageModel } from "ai";

export type Creds = { secret: Record<string, string>; config: Config };
type Make = (
	p: CatalogProvider,
	m: CatalogModel,
	c: Creds,
) => Promise<LanguageModel>;

const keyed = (p: CatalogProvider, m: CatalogModel, c: Creds) => ({
	apiKey: need(c.secret.apiKey, "API key"),
	baseURL: m.api ?? (p.api ? fillUrl(p.api, c.config) : undefined),
});

const ADAPTERS: Record<string, Make> = {
	"@ai-sdk/openai": async (p, m, c) =>
		(await import("@ai-sdk/openai")).createOpenAI(keyed(p, m, c))(m.id),
	"@ai-sdk/anthropic": async (p, m, c) =>
		(await import("@ai-sdk/anthropic")).createAnthropic(keyed(p, m, c))(m.id),
	"@ai-sdk/google": async (p, m, c) =>
		(await import("@ai-sdk/google")).createGoogle(keyed(p, m, c))(m.id),
	"@ai-sdk/xai": async (p, m, c) =>
		(await import("@ai-sdk/xai")).createXai(keyed(p, m, c))(m.id),
	"@ai-sdk/mistral": async (p, m, c) =>
		(await import("@ai-sdk/mistral")).createMistral(keyed(p, m, c))(m.id),
	"@ai-sdk/groq": async (p, m, c) =>
		(await import("@ai-sdk/groq")).createGroq(keyed(p, m, c))(m.id),
	"@ai-sdk/cerebras": async (p, m, c) =>
		(await import("@ai-sdk/cerebras")).createCerebras(keyed(p, m, c))(m.id),
	"@ai-sdk/togetherai": async (p, m, c) =>
		(await import("@ai-sdk/togetherai")).createTogetherAI(keyed(p, m, c))(m.id),
	"@ai-sdk/deepinfra": async (p, m, c) =>
		(await import("@ai-sdk/deepinfra")).createDeepInfra(keyed(p, m, c))(m.id),
	"@ai-sdk/cohere": async (p, m, c) =>
		(await import("@ai-sdk/cohere")).createCohere(keyed(p, m, c))(m.id),
	// includeUsage: the budget prompt (agent.ts) needs stream token counts.
	"@ai-sdk/openai-compatible": async (p, m, c) => {
		const custom = p.kind === "custom";
		const baseURL = custom
			? need(String(c.config.baseURL ?? ""), "base URL")
			: need(keyed(p, m, c).baseURL, "base URL");
		return (await import("@ai-sdk/openai-compatible")).createOpenAICompatible({
			name: p.id,
			baseURL,
			apiKey: custom ? c.secret.apiKey : keyed(p, m, c).apiKey,
			includeUsage: true,
			...(custom ? { fetch: publicFetch } : {}),
		})(m.id);
	},
	"@openrouter/ai-sdk-provider": async (p, m, c) =>
		(await import("@openrouter/ai-sdk-provider"))
			.createOpenRouter({ apiKey: keyed(p, m, c).apiKey })
			.chat(m.id),
	// Both keys as strings, so no session token is read from env.
	"@ai-sdk/amazon-bedrock": async (_p, m, c) =>
		(await import("@ai-sdk/amazon-bedrock")).createAmazonBedrock({
			region: need(String(c.config.region ?? ""), "region"),
			accessKeyId: need(c.secret.accessKeyId, "access key ID"),
			secretAccessKey: need(c.secret.secretAccessKey, "secret access key"),
		})(m.id),
	"@ai-sdk/google-vertex": async (_p, m, c) =>
		(await import("@ai-sdk/google-vertex")).createGoogleVertex({
			project: need(String(c.config.project ?? ""), "project"),
			location: need(String(c.config.location ?? ""), "location"),
			googleAuthOptions: {
				credentials: {
					client_email: need(c.secret.client_email, "service account"),
					private_key: need(c.secret.private_key, "service account"),
				},
			},
		})(m.id),
	"@ai-sdk/azure": async (_p, m, c) =>
		(await import("@ai-sdk/azure")).createAzure({
			resourceName: need(String(c.config.resourceName ?? ""), "resource name"),
			apiKey: need(c.secret.apiKey, "API key"),
		})(m.id),
};

for (const npm of ADAPTED_NPM)
	if (!ADAPTERS[npm]) throw new Error(`No adapter for ${npm}`);

function need<T>(v: T | undefined, what: string): T {
	if (!v) throw new Error(`Missing ${what} for this provider.`);
	return v;
}

// Claude on Vertex: Vertex's own credentials, Anthropic's API.
const vertexAnthropic: Make = async (_p, m, c) =>
	(await import("@ai-sdk/google-vertex/anthropic")).createVertexAnthropic({
		project: need(String(c.config.project ?? ""), "project"),
		location: need(String(c.config.location ?? ""), "location"),
		googleAuthOptions: {
			credentials: {
				client_email: need(c.secret.client_email, "service account"),
				private_key: need(c.secret.private_key, "service account"),
			},
		},
	})(m.id);

export function userModel(p: CatalogProvider, m: CatalogModel, creds: Creds) {
	if (m.npm === "@ai-sdk/google-vertex/anthropic")
		return vertexAnthropic(p, m, creds);
	return ADAPTERS[p.npm](p, m, creds);
}

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { isIP } from "node:net";
import {
	type Effort,
	findModel,
	isImageModelId,
	type ModelOption,
	mediaModels,
	videoModelId,
} from "./models";
import catalogJson from "./provider-catalog.json";

export const ADAPTED_NPM = [
	"@ai-sdk/openai",
	"@ai-sdk/anthropic",
	"@ai-sdk/google",
	"@ai-sdk/xai",
	"@ai-sdk/mistral",
	"@ai-sdk/groq",
	"@ai-sdk/cerebras",
	"@ai-sdk/togetherai",
	"@ai-sdk/deepinfra",
	"@ai-sdk/cohere",
	"@ai-sdk/openai-compatible",
	"@openrouter/ai-sdk-provider",
	"@ai-sdk/amazon-bedrock",
	"@ai-sdk/google-vertex",
	"@ai-sdk/azure",
];
export const EFFORTS = [
	"none",
	"minimal",
	"low",
	"medium",
	"high",
	"xhigh",
] as const satisfies readonly Effort[];

export type Kind =
	| "key"
	| "template"
	| "bedrock"
	| "vertex"
	| "azure"
	| "custom";

export type CatalogModel = {
	id: string;
	name: string;
	contextWindow: number;
	vision?: false;
	pdf?: false;
	efforts?: Effort[];
	api?: string;
	// A model on another package than its provider's (Claude on Vertex).
	npm?: string;
};
export type CatalogProvider = {
	id: string;
	name: string;
	npm: string;
	kind: Kind;
	api?: string;
	vars?: string[];
	doc?: string;
	models: CatalogModel[];
};
export type Catalog = CatalogProvider[];

export const catalog = catalogJson as Catalog;

export const CUSTOM: CatalogProvider = {
	id: "custom",
	name: "Custom endpoint",
	npm: "@ai-sdk/openai-compatible",
	kind: "custom",
	models: [],
};
const CUSTOM_ID = /^custom-[a-z][a-z0-9-]{1,29}$/;

export const findProvider = (id: unknown): CatalogProvider | undefined =>
	typeof id === "string" && CUSTOM_ID.test(id)
		? { ...CUSTOM, id }
		: catalog.find((p) => p.id === id);

export const PROVIDER_ID = /^[a-z0-9][a-z0-9.-]{0,39}$/;
const PREFIX = "byok:";
export const modelRef = (provider: string, model: string) =>
	`${PREFIX}${provider}/${model}`;

const userNamed = (p: CatalogProvider) =>
	p.kind === "custom" || p.kind === "azure";

export function parseRef(ref: unknown) {
	if (typeof ref !== "string" || !ref.startsWith(PREFIX)) return null;
	const rest = ref.slice(PREFIX.length);
	const slash = rest.indexOf("/");
	const provider = findProvider(rest.slice(0, slash));
	const id = rest.slice(slash + 1);
	if (!provider) return null;
	if (userNamed(provider))
		return MODEL_NAME.test(id) ? { provider, model: userModel(id, 0) } : null;
	const model = provider.models.find((m) => m.id === id);
	if (model) return { provider, model };
	// A model from the provider's live list (live-models.ts): the agent runs it only
	// if it's in this user's saved list (providerModels).
	return MODEL_NAME.test(id)
		? { provider, model: userModel(id, LIVE_WINDOW) }
		: null;
}

const LIVE_WINDOW = 128_000;
const userModel = (id: string, contextWindow: number): CatalogModel => ({
	id,
	name: id,
	contextWindow,
	vision: false,
	pdf: false,
});

export const asOption = (p: CatalogProvider, m: CatalogModel): ModelOption => ({
	id: modelRef(p.id, m.id),
	name: m.name,
	description: p.name,
	provider: p.name,
	via: p.name,
	efforts: m.efforts ?? [],
	contextWindow: m.contextWindow || 128_000,
	// The user's own key pays the provider: no credits.
	price: [0, 0, 0],
	...(m.vision === false ? { vision: false as const } : {}),
	...(m.pdf === false ? { pdf: false as const } : {}),
});

export function resolveModel(id: unknown): ModelOption {
	const hit = parseRef(id);
	return hit ? asOption(hit.provider, hit.model) : findModel(id);
}

// ---- The user's own key for media (vision, images, video)
// shortcut: image models by hand for the two providers with an AI SDK image API;
// sync them from models.dev when a third provider needs it.
export const OWN_IMAGE: Record<string, { id: string; name: string }[]> = {
	openai: [{ id: "gpt-image-2", name: "GPT Image 2" }],
	xai: [{ id: "grok-imagine-image", name: "Grok Imagine Image" }],
};
// An OpenRouter key runs any OpenRouter image model, and our priced video models.
const ANY_IMAGE = "openrouter";
const VIDEO = "openrouter";
export type MediaKind = "vision" | "image" | "video";

// `byok:<provider>/<model>` for a media kind, or null. The one check the channel and
// the tools share; whether the user saved that provider is checked when it runs.
export function parseMediaRef(kind: MediaKind, ref: unknown) {
	if (typeof ref !== "string" || !ref.startsWith(PREFIX) || ref.length > 300)
		return null;
	if (kind === "vision") {
		const hit = parseRef(ref);
		return hit && hit.model.vision !== false
			? { provider: hit.provider, model: hit.model.id }
			: null;
	}
	const rest = ref.slice(PREFIX.length);
	const slash = rest.indexOf("/");
	const provider = catalog.find((p) => p.id === rest.slice(0, slash));
	const model = rest.slice(slash + 1);
	if (!provider || slash < 0) return null;
	const ok =
		kind === "image"
			? provider.id === ANY_IMAGE
				? isImageModelId(model)
				: (OWN_IMAGE[provider.id] ?? []).some((m) => m.id === model)
			: provider.id === VIDEO && videoModelId.safeParse(model).success;
	return ok ? { provider, model } : null;
}

// What a user's saved providers add to the image and video pickers.
export function ownMedia(saved: string[]) {
	const name = (id: string) => catalog.find((p) => p.id === id)?.name ?? id;
	return {
		image: saved.flatMap((id) =>
			(OWN_IMAGE[id] ?? []).map((m) => ({
				id: modelRef(id, m.id),
				name: m.name,
				provider: name(id),
			})),
		),
		// The web lists OpenRouter's live image models under this provider's key.
		liveImage: saved.includes(ANY_IMAGE) ? name(ANY_IMAGE) : null,
		video: saved.includes(VIDEO)
			? mediaModels.video.map((m) => ({
					id: modelRef(VIDEO, m.id),
					name: m.name,
					provider: name(VIDEO),
				}))
			: [],
	};
}

export function providerModels(p: CatalogProvider, config: Config) {
	if (!userNamed(p)) {
		const known = new Set(p.models.map((m) => m.id));
		const live = Array.isArray(config.live) ? config.live : [];
		return [
			...p.models,
			// Newer than models.dev: no metadata, so text only and a safe window.
			...live
				.filter((id) => !known.has(id) && MODEL_NAME.test(id))
				.map((id) => userModel(id, LIVE_WINDOW)),
		];
	}
	const window = Number(config.contextWindow) || 128_000;
	return (Array.isArray(config.models) ? config.models : []).map((m) =>
		userModel(m, window),
	);
}

// ---- Provider form fields

export type Field = {
	name: string;
	label: string;
	type: "secret" | "json" | "text" | "list" | "number";
	optional?: true;
	placeholder?: string;
};
export type Config = Record<string, string | number | string[]>;
export type Saved = {
	secret: Record<string, string>;
	config: Config;
	hint: string;
};

const label = (v: string) =>
	v
		.toLowerCase()
		.split("_")
		.map((w) => w[0].toUpperCase() + w.slice(1))
		.join(" ");

export function fieldsOf(p: CatalogProvider): Field[] {
	const key: Field = { name: "apiKey", label: "API key", type: "secret" };
	switch (p.kind) {
		case "key":
			return [key];
		case "template":
			return [
				...(p.vars ?? []).map(
					(v): Field => ({ name: v, label: label(v), type: "text" }),
				),
				key,
			];
		case "bedrock":
			return [
				{
					name: "region",
					label: "AWS region",
					type: "text",
					placeholder: "us-east-1",
				},
				{ name: "accessKeyId", label: "Access key ID", type: "secret" },
				{ name: "secretAccessKey", label: "Secret access key", type: "secret" },
			];
		case "vertex":
			return [
				{
					name: "serviceAccount",
					label: "Service account key (JSON)",
					type: "json",
				},
				{
					name: "location",
					label: "Location",
					type: "text",
					placeholder: "us-central1",
				},
				{
					name: "project",
					label: "Project ID",
					type: "text",
					optional: true,
					placeholder: "From the JSON when empty",
				},
			];
		case "azure":
			return [
				{ name: "resourceName", label: "Resource name", type: "text" },
				key,
				{
					name: "models",
					label: "Deployment names",
					type: "list",
					placeholder: "gpt-5, my-deployment",
				},
				CONTEXT,
			];
		case "custom":
			return [
				{
					name: "name",
					label: "Name",
					type: "text",
					placeholder: "my-server",
				},
				{
					name: "baseURL",
					label: "Base URL",
					type: "text",
					placeholder: "https://api.example.com/v1",
				},
				{ ...key, optional: true },
				{
					name: "models",
					label: "Model names",
					type: "list",
					placeholder: "llama-4-70b, qwen3-32b",
				},
				CONTEXT,
			];
	}
}
const CONTEXT: Field = {
	name: "contextWindow",
	label: "Context window (tokens)",
	type: "number",
	placeholder: "128000",
};

const TOKEN = /^\S{8,4000}$/;
const MODEL_NAME = /^[\w.:@/-]{1,200}$/;
const RULES: Record<string, (v: string) => string | null> = {
	region: (v) =>
		/^[a-z]{2}(-[a-z]+)+-\d{1,2}$/.test(v) ? null : "Not an AWS region.",
	location: (v) =>
		/^[a-z][a-z0-9-]{1,39}$/.test(v) ? null : "Not a Google Cloud location.",
	project: (v) =>
		/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(v) ? null : "Not a project ID.",
	resourceName: (v) =>
		/^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(v)
			? null
			: "A resource name is letters, digits and hyphens.",
	name: (v) =>
		/^[a-z][a-z0-9-]{1,29}$/.test(v)
			? null
			: "Lowercase letters, digits and hyphens, starting with a letter.",
	baseURL: baseUrlError,
};
// Template values go into a URL: one host label or path part only.
const VAR = /^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*$/;

export function baseUrlError(raw: string): string | null {
	let url: URL;
	try {
		url = new URL(raw);
	} catch {
		return "That isn't a URL.";
	}
	if (url.protocol !== "https:") return "Use an https:// URL.";
	if (url.username || url.password || url.search || url.hash)
		return "Use the plain base URL, with no key, query or #.";
	const host = url.hostname.replace(/^\[|\]$/g, "");
	if (
		isIP(host) ||
		/^localhost$|\.(localhost|local|internal|lan|home|corp)$/i.test(host) ||
		!host.includes(".")
	)
		return "Use the server's public domain name.";
	return null;
}

function serviceAccount(raw: string) {
	if (raw.length > 20_000) return null;
	let j: unknown;
	try {
		j = JSON.parse(raw);
	} catch {
		return null;
	}
	const o = j as Record<string, unknown>;
	// external_account files make Google auth read files or call URLs.
	if (
		o?.type !== "service_account" ||
		typeof o.client_email !== "string" ||
		!/^[^\s@]+@[^\s@]+\.iam\.gserviceaccount\.com$/.test(o.client_email) ||
		typeof o.private_key !== "string" ||
		!o.private_key.startsWith("-----BEGIN PRIVATE KEY-----")
	)
		return null;
	return {
		client_email: o.client_email,
		private_key: o.private_key,
		project: typeof o.project_id === "string" ? o.project_id : "",
	};
}

export function checkCredentials(
	p: CatalogProvider,
	input: Record<string, unknown>,
): Saved | { error: string; field?: string } {
	const secret: Record<string, string> = {};
	const config: Config = {};
	for (const f of fieldsOf(p)) {
		const raw = input[f.name];
		const v = typeof raw === "string" ? raw.trim() : "";
		if (!v) {
			if (f.optional) continue;
			return { error: `${f.label} is required.`, field: f.name };
		}
		if (f.type === "secret") {
			if (!TOKEN.test(v))
				return { error: `That doesn't look like a ${f.label}.`, field: f.name };
			secret[f.name] = v;
		} else if (f.type === "json") {
			const sa = serviceAccount(v);
			if (!sa)
				return {
					error:
						"Paste a service account key file (JSON, type service_account).",
					field: f.name,
				};
			secret.client_email = sa.client_email;
			secret.private_key = sa.private_key;
			if (sa.project && !input.project) config.project = sa.project;
		} else if (f.type === "list") {
			const list = [...new Set(v.split(/[\s,]+/).filter(Boolean))];
			if (
				!list.length ||
				list.length > 50 ||
				!list.every((m) => MODEL_NAME.test(m))
			)
				return {
					error: "List up to 50 names, separated by commas.",
					field: f.name,
				};
			config[f.name] = list;
		} else if (f.type === "number") {
			const n = Number(v);
			if (!Number.isInteger(n) || n < 4_000 || n > 10_000_000)
				return {
					error: "A whole number of tokens, 4,000 to 10,000,000.",
					field: f.name,
				};
			config[f.name] = n;
		} else {
			const rule = RULES[f.name];
			const bad = rule ? rule(v) : VAR.test(v) ? null : "Not a valid value.";
			if (bad) return { error: bad, field: f.name };
			config[f.name] = v;
		}
	}
	if (p.kind === "vertex" && !config.project)
		return { error: "Project ID is required.", field: "project" };
	if (p.kind === "vertex" && RULES.project(String(config.project)))
		return { error: "Not a project ID.", field: "project" };
	// The hint shows at most the secret's last 4 characters.
	const main = secret.apiKey ?? secret.secretAccessKey;
	const hint = main
		? `…${main.slice(-4)}`
		: String(config.project ?? config.name ?? "saved");
	return { secret, config, hint };
}

export const fillUrl = (url: string, config: Config) =>
	url.replace(/\$\{(\w+)\}/g, (_, k: string) => {
		const v = String(config[k] ?? "");
		if (!VAR.test(v)) throw new Error(`Missing ${k}`);
		return v;
	});

// ---- Secrets at rest: AES-256-GCM, user+provider as associated data.
function masterKey(name = "PROVIDER_KEY_SECRET") {
	const key = Buffer.from(process.env[name] ?? "", "base64");
	if (key.length !== 32) throw new Error(`${name} must be 32 bytes, base64`);
	return key;
}
const aad = (userId: string, provider: string) =>
	Buffer.from(`${userId}\n${provider}`);

export function encryptKey(userId: string, provider: string, plain: string) {
	const iv = randomBytes(12);
	const c = createCipheriv("aes-256-gcm", masterKey(), iv);
	c.setAAD(aad(userId, provider));
	const body = Buffer.concat([c.update(plain, "utf8"), c.final()]);
	return `v1:${Buffer.concat([iv, c.getAuthTag(), body]).toString("base64")}`;
}

export function decryptKey(userId: string, provider: string, sealed: string) {
	if (!sealed.startsWith("v1:")) throw new Error("Unknown key format");
	const raw = Buffer.from(sealed.slice(3), "base64");
	const open = (key: Buffer) => {
		const d = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
		d.setAAD(aad(userId, provider));
		d.setAuthTag(raw.subarray(12, 28));
		return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString(
			"utf8",
		);
	};
	try {
		return open(masterKey());
	} catch (e) {
		// Sealed before a rotation: previous key opens it until providers:reseal.
		if (!process.env.PROVIDER_KEY_SECRET_PREVIOUS) throw e;
		return open(masterKey("PROVIDER_KEY_SECRET_PREVIOUS"));
	}
}

import type { Effort } from "./models";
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

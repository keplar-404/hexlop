import { findModel, type ModelOption } from "./models";
import { type Config, MODEL_NAME } from "./provider-fields";
import {
	type CatalogModel,
	type CatalogProvider,
	findProvider,
} from "./providers";

export const PROVIDER_ID = /^[a-z0-9][a-z0-9.-]{0,39}$/;

export const PREFIX = "byok:";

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
// An OpenRouter key runs any OpenRouter image model, and our priced video models.
// `byok:<provider>/<model>` for a media kind, or null. The one check the channel and
// the tools share; whether the user saved that provider is checked when it runs.
// What a user's saved providers add to the image and video pickers.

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

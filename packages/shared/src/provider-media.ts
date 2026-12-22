import { isImageModelId, mediaModels, videoModelId } from "./models";
import { modelRef, PREFIX, parseRef } from "./provider-refs";
import { catalog } from "./providers";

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

import { effortNames } from "@repo/shared/effort-names";
import { falModels } from "@repo/shared/fal-models";
import type { Link } from "@repo/shared/messengers";
import {
	findVisionModel,
	isPlatformImageId,
	mediaModels,
	pickEffort,
	visionModels,
} from "@repo/shared/models";
import { models } from "@repo/shared/models-list";
import { ownMedia } from "@repo/shared/provider-media";
import { modelRef, ownModels, resolveModel } from "@repo/shared/provider-refs";
import { falOn } from "../fal";
import { imageNames } from "../media";
import { savedProviders } from "../own";

export const KINDS = {
	chat: "Chat",
	reasoning: "Thinking",
	image: "Image",
	video: "Video",
	music: "Music",
	vision: "Vision",
} as const;
export type Kind = keyof typeof KINDS;
export type Choice = { id: string; name: string };
type Lists = {
	saved: Awaited<ReturnType<typeof savedProviders>>;
	images: Map<string, string> | null;
};

export const readLists = async (userId: string): Promise<Lists> => {
	const [saved, images] = await Promise.all([
		savedProviders(userId),
		imageNames(),
	]);
	return { saved, images };
};

const onKey = (list: Choice[]) =>
	list.map(({ id, name }) => ({ id, name: `${name} (your key)` }));

// What the website's pickers offer for each kind: ours first, then the user's own keys.
export function choicesOf(
	link: Pick<Link, "model">,
	{ saved, images }: Lists,
): Record<Kind, Choice[]> {
	const own = ownModels(saved);
	const media = ownMedia(saved.map((s) => s.provider));
	const all = [...(images ?? mediaModels.image.map((m) => [m.id, m.id]))].map(
		([id, name]) => ({ id, name }),
	);
	const fal = falOn() ? falModels : { image: [], video: [], music: [] };
	return {
		chat: [...models, ...onKey(own)],
		reasoning: resolveModel(link.model).efforts.map((id) => ({
			id,
			name: effortNames[id],
		})),
		image: [
			...all.filter((m) => isPlatformImageId(m.id)),
			...fal.image,
			...onKey(media.image),
			// An OpenRouter key runs any OpenRouter image model.
			...(media.liveImage
				? onKey(all.map((m) => ({ ...m, id: modelRef("openrouter", m.id) })))
				: []),
		],
		video: [...mediaModels.video, ...fal.video, ...onKey(media.video)],
		music: [...mediaModels.music, ...fal.music],
		vision: [...visionModels, ...onKey(own.filter((m) => m.vision !== false))],
	};
}

// The id in use for each kind; what was never picked is the default the agent uses.
export const currentOf = ({
	model,
	picks,
}: Pick<Link, "model" | "picks">): Record<Kind, string | undefined> => ({
	chat: resolveModel(model).id,
	reasoning: pickEffort(resolveModel(model), picks.reasoning),
	image: picks.image ?? mediaModels.image[0].id,
	video: picks.video ?? mediaModels.video[0].id,
	music: picks.music ?? mediaModels.music[0].id,
	vision: picks.vision ?? findVisionModel(undefined).id,
});

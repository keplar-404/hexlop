import type { ModelOption } from "@repo/shared/models";
import { mediaModels, visionModels } from "@repo/shared/models";
import { models } from "@repo/shared/models-list";
import { useEffect, useState } from "react";
import { useOwnMedia, useOwnModels } from "@/lib/providers";
import { getImageModels, type ImageModel } from "./image-models";
import type { Cap, Row } from "./picker-row";

// The rows of the prompt bar's four pickers: ours plus the user's own-key models.
export function useModelRows() {
	const own = useOwnModels();
	const media = useOwnMedia();
	const chatAll = [...models, ...own];
	const [images, setImages] = useState<ImageModel[]>([]);
	useEffect(() => {
		void getImageModels().then(setImages);
	}, []);

	const chatRows: Row[] = chatAll.map((x) => ({
		id: x.id,
		name: x.name,
		note: x.description,
		group: x.id.startsWith("byok:") ? `byok:${x.via}` : x.provider,
		logo: x.provider,
		cost: tier(x),
		caps: [
			...(x.vision === false ? [] : (["vision"] as const)),
			...(x.efforts.length ? (["reasoning"] as const) : []),
		],
	}));
	const visionRows: Row[] = visionModels
		.map((x) => ({
			id: x.id,
			name: x.name,
			note: "Reads images for a text-only chat model",
			group: labOf(x.id),
			logo: labOf(x.id),
			cost: x.id.endsWith(":free") ? "Free" : "$",
			caps: ["vision"] as Cap[],
		}))
		.concat(
			// The user's own chat models that read images.
			own
				.filter((x) => x.vision !== false)
				.map((x) => ({
					id: x.id,
					name: x.name,
					note: "Reads images, on your key",
					group: `byok:${x.via}`,
					logo: x.provider,
					cost: "Your key",
					caps: ["vision"],
				})),
		);
	const imageRows: Row[] = images.map((x) => ({
		id: x.id,
		name: x.name,
		note: x.id,
		group: x.lab,
		logo: labOf(x.id),
		caps: x.edit ? (["edits"] as Cap[]) : [],
	}));
	const ownRow = (x: { id: string; name: string; provider: string }) => ({
		id: x.id,
		name: x.name,
		note: "Runs on your key",
		group: `byok:${x.provider}`,
		logo: labOf(x.id.slice(5)),
		cost: "Your key",
		caps: [] as Cap[],
	});
	imageRows.push(
		...media.image.map(ownRow),
		// An OpenRouter key runs any OpenRouter image model.
		...(media.liveImage
			? images.map((x) => ({
					...ownRow({
						id: `byok:openrouter/${x.id}`,
						name: x.name,
						provider: media.liveImage ?? "",
					}),
					logo: labOf(x.id),
					caps: x.edit ? (["edits"] as Cap[]) : [],
				}))
			: []),
	);
	const videoRows: Row[] = mediaModels.video
		.map((x) => ({
			id: x.id,
			name: x.name,
			note: `$${x.price["480p"]}/s at 480p · $${x.price["1080p"]}/s at 1080p`,
			group: labOf(x.id),
			logo: labOf(x.id),
			caps: [] as Cap[],
		}))
		.concat(media.video.map(ownRow));
	return { chatAll, chatRows, visionRows, imageRows, videoRows };
}

const labOf = (id: string) => id.split("/")[0];

// Input price per million tokens → $ tiers, like T3's.
const tier = (m: ModelOption) => {
	const p = m.price[0];
	if (m.id.startsWith("byok:")) return "Your key";
	if (p === 0) return "Free";
	return p < 0.5 ? "$" : p < 2 ? "$$" : "$$$";
};

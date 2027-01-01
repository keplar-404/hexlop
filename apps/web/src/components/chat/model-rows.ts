import {
	creditsLabel,
	mediaCredits,
	messageCredits,
} from "@repo/shared/credit-rates";
import {
	imagePrice,
	isPlatformImageId,
	mediaModels,
	visionModels,
} from "@repo/shared/models";
import { models } from "@repo/shared/models-list";
import { useEffect, useState } from "react";
import { useOwnMedia, useOwnModels } from "@/lib/providers";
import { falImageRows, falVideoRows, musicRows, videoNote } from "./fal-rows";
import { getImageModels, type ImageModel } from "./image-models";
import type { Cap, Row } from "./picker-row";

// The rows of the prompt bar's pickers: ours plus the user's own-key models.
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
		// Which provider runs it (calls are pinned there, lib/model.ts) and what a message costs.
		note: [
			x.description,
			x.host && `on ${x.host}`,
			x.id.startsWith("byok:")
				? "on your key, no credits"
				: creditsLabel(messageCredits(x.price), "a message"),
		]
			.filter(Boolean)
			.join(" · "),
		group: x.id.startsWith("byok:") ? `byok:${x.via}` : x.provider,
		logo: x.provider,
		cost: isFree(x.price) ? "Free" : undefined,
		caps: [
			...(x.vision === false ? [] : (["vision"] as const)),
			...(x.efforts.length ? (["reasoning"] as const) : []),
		],
	}));
	const visionRows: Row[] = visionModels
		.map(
			(x): Row => ({
				id: x.id,
				name: x.name,
				note: `Reads images for a text-only chat model · about ${x.credits} credits an image`,
				group: labOf(x.id),
				logo: labOf(x.id),
				caps: ["vision"] as Cap[],
			}),
		)
		.concat(
			// The user's own chat models that read images.
			own
				.filter((x) => x.vision !== false)
				.map((x) => ({
					id: x.id,
					name: x.name,
					note: "Reads images · on your key, no credits",
					group: `byok:${x.via}`,
					logo: x.provider,
					caps: ["vision"],
				})),
		);
	const imageRows: Row[] = images
		.filter((x) => isPlatformImageId(x.id))
		.map((x) => ({
			id: x.id,
			name: x.name,
			// What the agent charges for it (imagePrice).
			note: `${mediaCredits(imagePrice(x.id))} credits an image`,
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
		caps: [] as Cap[],
	});
	imageRows.push(
		...(media.fal ? falImageRows : []),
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
			note: videoNote(x),
			group: labOf(x.id),
			logo: labOf(x.id),
			caps: [] as Cap[],
		}))
		.concat(media.fal ? falVideoRows : [], media.video.map(ownRow));
	return {
		chatAll,
		chatRows,
		visionRows,
		imageRows,
		videoRows,
		musicRows: musicRows(media.fal),
	};
}

const labOf = (id: string) => id.split("/")[0];

const isFree = (p: [number, number, number]) => p[0] + p[1] === 0;

"use client";

export type ImageModel = {
	id: string;
	name: string;
	lab: string;
	edit: boolean;
};

// -2: older cached copies lack `edit`, so they are refetched.
const IMAGE_KEY = "hexlop-image-models-2";

const IMAGE_TTL = 24 * 60 * 60_000;

let imageList: Promise<ImageModel[]> | undefined;

export const getImageModels = () => {
	try {
		localStorage.removeItem("hexlop-image-models");
		const saved = JSON.parse(localStorage.getItem(IMAGE_KEY) ?? "null") as {
			at: number;
			list: ImageModel[];
		} | null;
		if (saved && Date.now() - saved.at < IMAGE_TTL && saved.list.length)
			imageList ??= Promise.resolve(saved.list);
	} catch {}
	imageList ??= fetch("https://openrouter.ai/api/v1/images/models")
		.then((r) => (r.ok ? r.json() : { data: [] }))
		.then(
			({
				data,
			}: {
				data: {
					id: string;
					name: string;
					architecture?: { input_modalities?: string[] };
				}[];
			}) =>
				data.map(({ id, name, architecture }) => {
					const [lab, rest] = name.includes(": ")
						? name.split(": ", 2)
						: ["", name];
					return {
						id,
						name: rest,
						lab: lab || id.split("/")[0],
						edit: !!architecture?.input_modalities?.includes("image"),
					};
				}),
		)
		.then((list) => {
			try {
				if (list.length)
					localStorage.setItem(
						IMAGE_KEY,
						JSON.stringify({ at: Date.now(), list }),
					);
			} catch {}
			return list;
		})
		.catch(() => {
			imageList = undefined;
			return [];
		});
	return imageList;
};

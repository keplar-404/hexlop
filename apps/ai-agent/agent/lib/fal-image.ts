import type { falModels } from "@repo/shared/fal-models";
import { falRun } from "./fal";
import { type Ctx, saveBytes, viewLink } from "./files";
import { holdMedia, NO_CREDITS_PICK, overQuota } from "./media";
import { DAILY } from "./media-source";

// Exact shapes in steps of 32, all under the size where the price goes up.
const SIZES: Record<string, [number, number]> = {
	"1:1": [1024, 1024],
	"16:9": [1536, 864],
	"9:16": [864, 1536],
	"4:3": [1152, 864],
	"3:4": [864, 1152],
	"3:2": [1248, 832],
	"2:3": [832, 1248],
};

// An image from a fal.ai model the user picked: new, or changed from a file (`edit`).
export async function falImage(
	ctx: Ctx,
	userId: string,
	model: (typeof falModels)["image"][number],
	input: {
		kind: "image" | "edit";
		prompt: string;
		path?: string;
		fileId?: string;
		aspect?: string;
	},
) {
	const job = input.kind === "edit" ? model.edit : model;
	if (!job)
		return {
			error: `${model.name} can't edit images. Ask the user to pick a model marked "Edits images" in the prompt bar's image picker.`,
		};
	const from = input.kind === "edit" ? await viewLink(ctx, input) : null;
	if (from && "error" in from) return from;
	if (await overQuota(userId, "image", 1)) return { error: DAILY };
	const hold = await holdMedia(userId, job.price);
	if (!hold) return { error: NO_CREDITS_PICK };
	try {
		const [width, height] = SIZES[input.aspect ?? (from ? "" : "1:1")] ?? [];
		const made = await falRun<{ images?: { url: string }[] }>(
			job.run,
			{
				prompt: input.prompt,
				output_format: "png",
				...(from ? { image_urls: [from.url] } : {}),
				...(width ? { image_size: { width, height } } : {}),
			},
			180_000,
		);
		if ("error" in made) return made;
		const url = made.images?.[0]?.url;
		const res = url
			? await fetch(url, { signal: AbortSignal.timeout(60_000) })
			: null;
		if (!res?.ok) return { error: "The model returned no image." };
		await hold.pay(job.price, `Image · ${model.name}`);
		const type = res.headers.get("content-type")?.split(";")[0] ?? "image/png";
		return saveBytes(
			ctx,
			`image.${type.split("/")[1] ?? "png"}`,
			type,
			new Uint8Array(await res.arrayBuffer()),
		);
	} finally {
		await hold.free();
	}
}

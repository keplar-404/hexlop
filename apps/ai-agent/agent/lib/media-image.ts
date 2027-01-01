import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { falModel } from "@repo/shared/fal-models";
import {
	imagePrice,
	isPlatformImageId,
	NO_TRAINING,
	pickMediaModel,
} from "@repo/shared/models";
import { parseMediaRef } from "@repo/shared/provider-media";
import type { ImageModel } from "ai";
import { falOn } from "./fal";
import { falImage } from "./fal-image";
import { type Ctx, saveBytes } from "./files";
import {
	canEditImages,
	holdMedia,
	isImageModel,
	NO_CREDITS_PICK,
	overQuota,
} from "./media";
import { DAILY, source } from "./media-source";
import { ownCreds, ownImageModel } from "./own";

const provider = createOpenRouter({
	apiKey: process.env.OPENROUTER_API_KEY,
	extraBody: { provider: NO_TRAINING },
});

type Input = {
	kind: "image" | "edit";
	prompt?: string;
	path?: string;
	fileId?: string;
	model?: string;
	aspect?: `${number}:${number}`;
	picked: unknown;
};

// `image` makes one from the prompt; `edit` makes a new one from a file and the prompt.
export async function makeImage(ctx: Ctx, userId: string, input: Input) {
	const { kind, prompt, path, fileId, model, aspect, picked } = input;
	if (!prompt) return { error: `${kind} needs prompt` };
	const fal = falOn() && falModel("image", picked);
	if (fal)
		return falImage(ctx, userId, fal, { kind, prompt, path, fileId, aspect });
	const read = () =>
		kind === "edit"
			? source(ctx, { path, fileId }, 10 * 1024 * 1024)
			: Promise.resolve(null);
	const draw = async (m: ImageModel, from: { bytes: Uint8Array } | null) => {
		const { generateImage } = await import("ai");
		// Backup for models that ignore aspect_ratio.
		const text = aspect ? `${prompt}\n\nAspect ratio ${aspect}.` : prompt;
		const { image } = await generateImage({
			model: m,
			prompt: from ? { images: [from.bytes], text } : text,
			aspectRatio: aspect,
			abortSignal: ctx.abortSignal,
		});
		return image;
	};
	const save = (image: Awaited<ReturnType<typeof draw>>) =>
		saveBytes(
			ctx,
			`image.${image.mediaType.split("/")[1] ?? "png"}`,
			image.mediaType,
			image.uint8Array,
		);
	// A model of the user's own key: their provider bills it, so no credits and no daily limit of ours.
	const own = parseMediaRef("image", picked);
	if (own?.provider.id === "openrouter" && !(await isImageModel(own.model)))
		return { error: `${own.model} isn't an OpenRouter image model.` };
	if (own) {
		const from = await read();
		if (from && "error" in from) return from;
		const creds = await ownCreds(userId, own.provider);
		if ("error" in creds) return creds;
		let image: Awaited<ReturnType<typeof draw>>;
		try {
			image = await draw(
				await ownImageModel(own.provider, own.model, creds),
				from,
			);
		} catch (error) {
			return {
				error: `${own.provider.name} couldn't make the image: ${String(error)}`,
			};
		}
		return save(image);
	}
	const imageModel =
		isPlatformImageId(picked) && (await isImageModel(picked))
			? picked
			: pickMediaModel("image", model).id;
	// Check before reading the file or counting the quota.
	if (kind === "edit" && !(await canEditImages(imageModel)))
		return {
			error: `The image model ${imageModel} can't edit images (it takes text only). Ask the user to pick a model marked "Edits images" in the prompt bar's image picker.`,
		};
	const from = await read();
	if (from && "error" in from) return from;
	if (await overQuota(userId, "image", 1)) return { error: DAILY };
	const price = imagePrice(imageModel);
	const hold = await holdMedia(userId, price);
	if (!hold)
		return {
			error: NO_CREDITS_PICK,
		};
	try {
		const image = await draw(provider.imageModel(imageModel), from);
		await hold.pay(price, `Image · ${imageModel}`);
		return save(image);
	} finally {
		await hold.free();
	}
}

import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { appUserId } from "../lib/db";
import { findAssets } from "../lib/file-kit/find";
import { fileInput, giveInput, passwordInput } from "../lib/file-kit/input";
import { fileJob, tooMany } from "../lib/file-kit/run";
import { notInPlan } from "../lib/mode";
import { savedForModel } from "../lib/saved";

const DRAWN = /\.(png|jpe?g|webp|gif|bmp|tiff?|avif|hei[cf]|svg)$/i;

const tool = defineTool({
	description:
		"Get the pictures and other assets out of a file, each as its own file. A PDF or Office file (docx, xlsx, pptx, odt…, doc, xls, ppt): without `find`, the pictures, sounds, videos and sheets stored inside come out in their original quality, free. An image or screenshot, or charts and drawings of a document: a vision model finds what `find` describes (omit it on an image for every asset) and cuts each one out; this costs a few credits, first 10 pages.",
	inputSchema: z.object({
		file: fileInput,
		find: z
			.string()
			.min(1)
			.max(500)
			.optional()
			.describe("What to cut out, e.g. 'the logo and each product photo'"),
		password: passwordInput,
		give: giveInput.default(true),
	}),
	label: { start: () => "Extract assets" },
	toModelOutput: savedForModel,
	async execute({ file, find, password, give }, ctx) {
		if (!find && !DRAWN.test(file))
			return fileJob(ctx, { op: "extract", password }, [file], give);
		const userId = appUserId(ctx.session.auth.current);
		if (!userId) return { error: "Sign in to work on files." };
		const stop = await tooMany(userId);
		if (stop) return { error: stop };
		return findAssets(ctx, userId, { file, find, password }, give);
	},
});

export default defineDynamic(notInPlan(tool));

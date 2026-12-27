import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { fileInput, giveInput, passwordInput } from "../lib/file-kit/input";
import { fileJob } from "../lib/file-kit/run";
import { notInPlan } from "../lib/mode";
import { savedForModel } from "../lib/saved";

const LABELS = {
	convert: "Convert a file",
	compress: "Make a file smaller",
	resize: "Resize a picture",
	rotate: "Turn a file",
	merge: "Join files into a PDF",
	protect: "Lock a PDF",
	unlock: "Unlock a PDF",
	clean: "Remove hidden data",
	zip: "Zip files",
	unzip: "Unzip a file",
	qr: "Make a QR code",
	trim: "Cut a clip",
};
const ACTIONS = Object.keys(LABELS) as [keyof typeof LABELS];
const TO = z.enum(
	"pdf docx xlsx pptx odt ods odp csv txt png jpg webp avif gif bmp tiff ico mp4 webm mov mp3 wav m4a ogg flac".split(
		" ",
	) as [string],
);

const tool = defineTool({
	description:
		"Everyday jobs on files; the originals stay as they are. `convert` to `to`: images, Office files, PDF (to docx, txt, png or jpg pages), sound and video (mp4 to mp3, gif…). `compress` images, PDF, sound, video. `resize` an image (`width` or `height` keeps its shape). `rotate` an image or PDF by `degrees` clockwise. `merge` PDFs, images and Office files into one PDF, in order. `protect` / `unlock` a PDF with `password`. `clean`: remove place, camera and author data before sharing. `zip`, `unzip`. `qr`: a QR code of `text`. `trim` sound or video from `start` for `seconds`.",
	inputSchema: z.object({
		action: z.enum(ACTIONS),
		files: z
			.array(fileInput)
			.max(30)
			.default([])
			.describe("One file; several only for merge and zip; none for qr"),
		to: TO.optional(),
		width: z.number().int().min(1).max(20_000).optional(),
		height: z.number().int().min(1).max(20_000).optional(),
		degrees: z
			.union([z.literal(90), z.literal(180), z.literal(270)])
			.optional(),
		quality: z.number().int().min(20).max(95).optional(),
		text: z.string().max(2000).optional(),
		start: z.number().min(0).max(86_400).optional(),
		seconds: z.number().min(0.1).max(7200).optional(),
		password: passwordInput,
		give: giveInput.default(true),
	}),
	label: { start: ({ action }) => LABELS[action] },
	toModelOutput: savedForModel,
	async execute({ action, files, give, ...how }, ctx) {
		const many = action === "merge" || action === "zip";
		if (action !== "qr" && !files.length) return { error: "Give a file." };
		if (!many && files.length > 1)
			return { error: `${action} takes one file. Call it once for each.` };
		if (action === "convert" && !how.to)
			return { error: "convert needs `to`." };
		return fileJob(ctx, { op: action, ...how }, files, give);
	},
});

export default defineDynamic(notInPlan(tool));

import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { fileInput, giveInput, passwordInput } from "../lib/file-kit/input";
import { fileJob } from "../lib/file-kit/run";
import { notInPlan } from "../lib/mode";
import { savedForModel } from "../lib/saved";

const px = z.number().int().min(0).max(1_000_000);

const tool = defineTool({
	description:
		"Cut a long image or a long PDF or Office file into parts (at most 50). Use it before reading a very tall or wide screenshot or a PDF of many pages: a vision model shrinks a big picture until its text can't be read, so split it, then `view_file` each part's path in order. An image: omit everything for readable parts that overlap a little, or give `rows`/`columns`, `pieceSize`, or exact `boxes`. A PDF: `pages` for exact parts, or `every` that many pages (10).",
	inputSchema: z.object({
		file: fileInput,
		pages: z
			.string()
			.max(300)
			.optional()
			.describe("PDF: one part per item, e.g. '1-3,7,10-'"),
		every: z.number().int().min(1).max(500).optional(),
		rows: z.number().int().min(1).max(50).optional(),
		columns: z.number().int().min(1).max(50).optional(),
		pieceSize: px
			.min(100)
			.optional()
			.describe("Image: pixels of each part along the long side"),
		boxes: z
			.array(z.array(px).length(4))
			.min(1)
			.max(50)
			.optional()
			.describe("Image: [left, top, right, bottom] in pixels"),
		password: passwordInput,
		give: giveInput.default(false),
	}),
	label: { start: () => "Split a file" },
	toModelOutput: savedForModel,
	execute: ({ file, give, ...how }, ctx) =>
		fileJob(ctx, { op: "split", ...how }, [file], give),
});

export default defineDynamic(notInPlan(tool));

import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { r2ToComputer } from "../lib/files";
import { notInPlan } from "../lib/mode";

const tool = defineTool({
	description:
		"Copy a file from the chat (one the user attached, one you shared, or media you made) onto your computer, into ~/Uploads, by its file id. Use it only when you need the file on the computer (to edit, convert or open it).",
	inputSchema: z.object({ fileId: z.string().min(1).max(1024) }),
	label: { start: () => "Copy the file to the computer" },
	execute: ({ fileId }, ctx) => r2ToComputer(ctx, fileId, "Uploads"),
});

export default defineDynamic(notInPlan(tool));

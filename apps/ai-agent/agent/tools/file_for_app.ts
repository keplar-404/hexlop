import { fileToApp } from "@repo/shared/app-files";
import { DAY_MS, overLimit } from "@repo/shared/rate-limit";
import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { appUserId, db } from "../lib/db";
import { notInPlan } from "../lib/mode";

// A looping model can't copy files all day.
const PER_DAY = 100;

const tool = defineTool({
	description:
		"Get a file of this chat ready for an app action that takes one: an email attachment, a post's picture or video, an upload. Give the file's id (`key`; `share_file` a file from your computer first to get one) and the exact action slug; put the returned `file` in that action's file argument as it is, right away. Instagram takes only JPEG pictures: convert with `file_tool` first. Up to 50 MB. In a routine, for something the user must approve, use `request_approval` instead.",
	inputSchema: z.object({
		fileId: z.string().min(1).max(1024),
		tool: z
			.string()
			.regex(/^[A-Z0-9_]{3,120}$/)
			.describe("The action that takes the file, e.g. GMAIL_SEND_EMAIL"),
	}),
	label: { start: () => "Get the file ready for the app" },
	async execute({ fileId, tool }, ctx) {
		const userId = appUserId(ctx.session.auth.current);
		if (!userId) return { error: "No such file." };
		if (await overLimit(db(), `file-for-app:${userId}`, PER_DAY, DAY_MS))
			return { error: "Too many files were sent today. Try again tomorrow." };
		const { Composio } = await import("@composio/core");
		return fileToApp(new Composio(), userId, fileId, tool).then(
			(file) => ({ file }),
			(e: Error) => ({ error: e.message }),
		);
	},
});

export default defineDynamic(notInPlan(tool));

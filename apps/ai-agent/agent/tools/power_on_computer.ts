// Not computer_*: the panel treats those as "in use". Panel picks the computer up on its next poll.
import { terminalComputer } from "@repo/shared/terminal";
import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { appUserId, db } from "../lib/db";
import { notInPlan } from "../lib/mode";

const tool = defineTool({
	description:
		"Turn on (resume) the user's cloud computer, like its power button. Open apps and files come back as they were. Creates the computer if the user has none. Only when the user asks; other computer tools wake it by themselves.",
	inputSchema: z.object({}),
	label: { start: () => "Turn on the computer" },
	async execute(_input, ctx) {
		const userId = appUserId(ctx.session.auth.current);
		if (!userId) return { error: "Sign in to use your computer." };
		// Resumes a paused computer, reboots one shut down from inside, or creates one.
		await terminalComputer(db(), userId, `Agent power on · ${ctx.session.id}`);
		return { on: true };
	},
});

export default defineDynamic(notInPlan(tool));

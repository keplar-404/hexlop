// Not computer_*: the panel treats those as "in use" and would wake the computer.
import { pauseComputer } from "@repo/shared/computer-power";
import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { appUserId, db } from "../lib/db";
import { notInPlan } from "../lib/mode";

const tool = defineTool({
	description:
		"Turn off (pause) the user's cloud computer, like its power button. Open apps and files are kept and come back when it's turned on again. To turn it on, just use any computer tool (e.g. computer_shell with `true`): it wakes up by itself. Only when the user asks. Never use shutdown, poweroff or reboot in the shell: they break the computer.",
	inputSchema: z.object({}),
	label: { start: () => "Turn off the computer" },
	async execute(_input, ctx) {
		const userId = appUserId(ctx.session.auth.current);
		if (!userId) return { error: "Sign in to use your computer." };
		return (await pauseComputer(db(), userId))
			? { paused: true }
			: { error: "There is no computer to turn off." };
	},
});

export default defineDynamic(notInPlan(tool));

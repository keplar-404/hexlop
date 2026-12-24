import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { onComputer } from "../lib/computer";
import { wrongHarness } from "../lib/harness";
import { notInPlan } from "../lib/mode";

const tool = defineTool({
	description:
		"Run a bash command on the user's cloud computer (Ubuntu 22.04), as your own Linux user on your own desktop, which the user can watch live. Your home folder persists; ~/Shared is shared with the user's other agents. Install apps with `sudo hexlop-install PKG...` (Ubuntu package names; the only sudo allowed) or user-level tools (pip --user, uv). Use it for files, installing software and running code. It has no screen: open and close apps and the browser with `app` (e.g. open `libreoffice --calc ~/file.ods`). Returns exit code, stdout and stderr.",
	inputSchema: z.object({
		command: z.string().min(1).max(20_000),
		timeoutSeconds: z.number().int().min(1).max(600).default(120),
	}),
	label: {
		start: ({ command }) => `Run \`${command.slice(0, 60)}\` on the computer`,
	},
	async execute({ command, timeoutSeconds }, ctx) {
		const error = wrongHarness({ command });
		if (error) return { error };
		// No screen here: a window opened from the shell would skip the CUA harness.
		return onComputer(ctx, `unset DISPLAY\n${command}`, {
			timeoutMs: timeoutSeconds * 1000,
			signal: ctx.abortSignal,
		});
	},
});

export default defineDynamic(notInPlan(tool));

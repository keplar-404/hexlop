import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { desktopStep } from "../lib/computer";
import { CUA } from "../lib/cua-helper";
import { wrongHarness } from "../lib/harness";
import { notInPlan } from "../lib/mode";

// Shown on the approval card and the step row, where a driver tool's name says nothing to the user.
const SAY: Record<string, string> = {
	get_window_state: "Look at the window",
	list_windows: "List the open windows",
	run_steps: "Click and type in the app",
	verify_state: "Check the window",
};

const tool = defineTool({
	description:
		"Advanced CUA computer harness, for what `app` can't do in a desktop app: call one driver tool such as list_windows, launch_app, get_window_state, run_steps, click, type_text, invoke_menu or verify_state with its JSON args. Load the `cua-computer-harness` skill first for the loop and rules. Desktop steps run one at a time per agent. The user watches the desktop live.",
	inputSchema: z.object({
		tool: z
			.string()
			.regex(/^[a-z][a-z0-9_]{1,63}$/)
			.describe("Driver tool name, e.g. get_window_state"),
		args: z.record(z.string(), z.unknown()).default({}),
	}),
	label: {
		start: ({ tool }) => SAY[tool] ?? `Desktop: ${tool.replaceAll("_", " ")}`,
	},
	async execute({ tool, args }, ctx) {
		const error = wrongHarness({ driverTool: tool });
		if (error) return { error };
		const input: Record<string, unknown> = { ...args };
		// Text only: screenshots can't reach the model here.
		if (tool === "get_window_state") input.include_screenshot ??= false;
		return desktopStep(ctx, "python3 -", {
			stdin: `${CUA}
args = json.loads(${JSON.stringify(JSON.stringify(input))})
w = next((w for w in windows() if w["window_id"] == args.get("window_id")), None)
if w:
    show(w)
print(json.dumps(call("${tool}", args)))`,
			timeoutMs: 120_000,
			signal: ctx.abortSignal,
		});
	},
});

export default defineDynamic(notInPlan(tool));

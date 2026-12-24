import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { runBrowser } from "../lib/browser";
import { wrongHarness } from "../lib/harness";
import { notInPlan } from "../lib/mode";

const tool = defineTool({
	description:
		"Advanced browser harness: Python inside the front browser tab (pre-imported helpers: goto_url, page_info, wait_for_load, click_at_xy, js, cdp, list_tabs, switch_tab…); print what you need. Only for work in a page that the simpler `browser` tool can't do. It can't open or close tabs or the browser: `app` does. Load the `browser-harness` skill first. The user watches live and can take control (captcha, sign-in).",
	inputSchema: z.object({
		script: z.string().min(1).max(20_000),
	}),
	label: { start: () => "Use the browser (script)" },
	async execute({ script }, ctx) {
		const error = wrongHarness({ script });
		return error ? { error } : runBrowser(ctx, script);
	},
});

export default defineDynamic(notInPlan(tool));

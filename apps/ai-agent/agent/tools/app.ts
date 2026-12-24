import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { HELPER } from "../lib/app-helper";
import { desktopStep } from "../lib/computer";
import { DRAW_HELP, GIMP } from "../lib/gimp-helper";
import { notInPlan } from "../lib/mode";

const ACTION = {
	open: (a: { name?: string }) => `open_app(${JSON.stringify(a.name)})`,
	close: (a: { window?: string }) => `close_app(${JSON.stringify(a.window)})`,
	new_tab: (a: { url?: string }) => `new_tab(${JSON.stringify(a.url ?? "")})`,
	close_tab: () => "close_tab()",
	read: (a: { window?: string }) =>
		a.window ? `read(${JSON.stringify(a.window)})` : "read()",
	click: (a: { element?: number; elements?: number[] }) => `
for n in ${JSON.stringify(a.elements?.length ? a.elements : [a.element])}:
    if not act("click", n, {}):
        break
    time.sleep(0.6)  # the cursor's glide, so the user sees each click
read()`,
	type: (a: { element?: number; text?: string; submit?: boolean }) => `
text = ${JSON.stringify(a.text ?? "")}
if not act("set_value", ${a.element}, {"value": text}):
    act("type_text", ${a.element}, {"text": text})
${a.submit ? `act("press_key", ${a.element}, {"key": "Return"})` : ""}
time.sleep(0.5)
read()`,
	draw: (a: { script?: string }) =>
		`${GIMP}\ndraw(${JSON.stringify(a.script)})`,
} as const;

const tool = defineTool({
	description:
		"The CUA computer harness: everything on the user's computer outside a web page. `open` any app by name (LibreOffice, GIMP, text editor, file manager, calculator, or `browser`), `close` one by its window title, open a browser tab with `new_tab` (and its url) and close the front one with `close_tab`. In an app: `read` its window (a numbered list of buttons, fields, menus and text), `click` an item by its number (or several in order with `elements`, e.g. a whole calculation), `type` into a field by its number (submit: true presses Enter). `draw` makes pictures in GIMP, live in its window. Each action returns the window again. Desktop steps run one at a time per agent. The user watches live.",
	inputSchema: z.object({
		action: z.enum([
			"open",
			"close",
			"new_tab",
			"close_tab",
			"read",
			"click",
			"type",
			"draw",
		]),
		name: z
			.string()
			.max(200)
			.optional()
			.describe(
				"For open: the app, e.g. browser, galculator, gedit, libreoffice --calc",
			),
		url: z.string().url().max(2000).optional().describe("For new_tab"),
		window: z
			.string()
			.max(200)
			.optional()
			.describe(
				"Part of a window title. For close: which window; for read: to switch windows",
			),
		element: z
			.number()
			.int()
			.min(0)
			.max(10_000)
			.optional()
			.describe("For click and type: the [number] from read"),
		elements: z
			.array(z.number().int().min(0).max(10_000))
			.max(30)
			.optional()
			.describe(
				"For click: several numbers clicked in order in one step (e.g. keys 1, 2, ×, 1, 2, =)",
			),
		text: z.string().max(5000).optional().describe("For type"),
		submit: z.boolean().optional().describe("For type: press Enter after"),
		script: z.string().max(20_000).optional().describe(DRAW_HELP),
	}),
	label: {
		start: ({ action, name, window, url, element }) =>
			({
				open: `Open ${name}`,
				close: `Close ${window}`,
				new_tab: url ? `Open a tab: ${url}` : "Open a new tab",
				close_tab: "Close the browser tab",
				read: "Read the window",
				click: `Click item ${element ?? "by number"}`,
				type: `Type into item ${element}`,
				draw: "Draw in GIMP",
			})[action],
	},
	async execute(input, ctx) {
		const missing =
			input.action === "open" && !input.name
				? "name"
				: input.action === "close" && !input.window
					? "window"
					: (input.action === "click" &&
								input.element === undefined &&
								!input.elements?.length) ||
							(input.action === "type" && input.element === undefined)
						? "element"
						: input.action === "draw" && !input.script
							? "script"
							: "";
		if (missing) return { error: `${input.action} needs ${missing}` };
		return desktopStep(ctx, "python3 -", {
			stdin: HELPER + ACTION[input.action](input),
			timeoutMs: 180_000,
			signal: ctx.abortSignal,
		});
	},
});

export default defineDynamic(notInPlan(tool));

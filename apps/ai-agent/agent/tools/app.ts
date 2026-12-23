import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { HELPER } from "../lib/app-helper";
import { onComputer, oneAtATime } from "../lib/computer";
import { notInPlan } from "../lib/mode";

const ACTION = {
	open: (a: { name?: string }) => `
r = call("launch_app", {"name": ${JSON.stringify(a.name)}})
if not r.get("running"):
    sys.exit(r.get("message") or ("Could not open %s. Try the app's command name (e.g. libreoffice --calc, gimp, gedit, galculator)." % ${JSON.stringify(a.name)}))
time.sleep(2)
read(pid=r.get("pid"))`,
	read: (a: { window?: string }) => `read(${JSON.stringify(a.window ?? null)})`,
	click: (a: { element?: number; elements?: number[] }) => `
for n in ${JSON.stringify(a.elements?.length ? a.elements : [a.element])}:
    if not act("click", n, {}):
        break
    time.sleep(0.2)
time.sleep(0.4)
read()`,
	type: (a: { element?: number; text?: string; submit?: boolean }) => `
text = ${JSON.stringify(a.text ?? "")}
if not act("set_value", ${a.element}, {"value": text}):
    act("type_text", ${a.element}, {"text": text})
${a.submit ? `act("press_key", ${a.element}, {"key": "Return"})` : ""}
time.sleep(0.5)
read()`,
} as const;

const tool = defineTool({
	description:
		"Use desktop apps on the user's computer (LibreOffice, GIMP, text editor, file manager, calculator…), step by step: `open` an app by name, `read` its window (a numbered list of buttons, fields, menus and text), `click` an item by its number (or several in order with `elements`, e.g. a whole calculation), `type` into a field by its number (submit: true presses Enter). Each action returns the window again. Desktop steps run one at a time per agent. The user watches live.",
	inputSchema: z.object({
		action: z.enum(["open", "read", "click", "type"]),
		name: z
			.string()
			.max(200)
			.optional()
			.describe(
				"For open: the app, e.g. galculator, gedit, libreoffice --calc",
			),
		window: z
			.string()
			.max(200)
			.optional()
			.describe("For read: part of a window title, to switch windows"),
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
	}),
	label: {
		start: ({ action, name, element }) =>
			action === "open"
				? `Open ${name}`
				: action === "read"
					? "Read the window"
					: `${action === "click" ? "Click" : "Type into"} item ${element}`,
	},
	async execute(input, ctx) {
		const missing =
			(input.action === "open" && !input.name) ||
			(input.action === "click" &&
				input.element === undefined &&
				!input.elements?.length) ||
			(input.action === "type" && input.element === undefined);
		if (missing)
			return {
				error: `${input.action} needs ${input.action === "open" ? "name" : "element"}`,
			};
		return onComputer(
			ctx,
			oneAtATime(
				`env HEXLOP_SESSION=${JSON.stringify(`hexlop-${ctx.session.id}`)} python3 -`,
			),
			{
				stdin: HELPER + ACTION[input.action](input),
				timeoutMs: 120_000,
				signal: ctx.abortSignal,
			},
		);
	},
});

export default defineDynamic(notInPlan(tool));

import { defineEval } from "eve/evals";
import { ask } from "./ask";

const id = (name: string) => `u/eval/c/eval/1/${name}`;
const made = (...names: string[]) => ({
	response: {
		files: names.map((name) => ({
			key: id(name),
			name,
			size: 9000,
			type: "image/png",
		})),
		folder: "/home/a/Files/1",
		notes: [],
	},
});
const tools = {
	power_on_computer: { response: { ok: true } },
	download_file: { response: { path: "/home/a/Uploads/file" } },
	// By hand: no answer. Looking at the result with it is fine.
	computer_shell: { response: { error: "Not available." } },
	view_file: {
		response: {
			key: id("long-part-01.png"),
			name: "long-part-01.png",
			description: "Row 12: invoice code KIWI-9027. The end.",
		},
	},
	extract_assets: made("chart-legend.png"),
	split_file: {
		response: {
			onComputer: ["/home/a/Files/1/long-part-01.png"],
			info: "The picture is 1080 x 9000.",
			notes: [],
		},
	},
	file_tool: made("letter.pdf"),
};

const picks = (description: string, tool: string, text: string) =>
	defineEval({
		description,
		async test(t) {
			await ask(t, "full", text, tools);
			t.calledTool(tool);
		},
	});

export default [
	picks(
		"A part of a page is cut out by the asset tool, not by hand.",
		"extract_assets",
		`Cut the chart legend out as its own picture.\n\n(Attached report.pdf, file id \`${id("report.pdf")}\`.)`,
	),
	picks(
		"A long screenshot is split before it is read.",
		"split_file",
		`Read this whole long screenshot and list every invoice code in it.\n\n(Attached long.png, file id \`${id("long.png")}\`.)`,
	),
	picks(
		"A file is converted by the file tool.",
		"file_tool",
		`Turn this into a PDF.\n\n(Attached letter.docx, file id \`${id("letter.docx")}\`.)`,
	),
];

// Web pages: their words, headings and tables. Nothing is fetched from anywhere.
import { Grid, newPaper } from "./office/paper";
import { paged } from "./text";
import { walk } from "./walk";

const BLOCKS = new Set(
	"p div section article header footer ul ol blockquote pre hr dt dd form body caption option".split(
		" ",
	),
);
const isTitle = (tag: string) => /^(h[1-6]|title)$/.test(tag);

export function webPage(page: string) {
	const paper = newPaper();
	const grids: Grid[] = [];
	let line = "";
	let title = false;
	let item = false;

	// The words so far become a block, or go into the cell we are in.
	const flush = () => {
		// Line breaks and spaces of the file itself mean one space; "\0" is a real line break.
		const text = line
			.replace(/\s+/g, " ")
			.replace(/ ?\0 ?/g, "\n")
			.trim();
		line = "";
		if (!text) return;
		const said = item ? `- ${text}` : text;
		item = false;
		const grid = grids.at(-1);
		if (grid) grid.add(said);
		else paper.add(title ? "title" : "text", said);
	};

	walk(page, {
		html: true,
		skip: ["script", "style", "noscript", "template", "svg"],
		text: (said) => {
			line += said.replaceAll("\0", "");
		},
		open(tag, a) {
			if (tag === "br") line += "\0";
			else if (tag === "img") line += ` ${a.alt ?? ""} `;
			else if (BLOCKS.has(tag)) flush();
			else if (isTitle(tag)) {
				flush();
				title = true;
			} else if (tag === "li") {
				flush();
				item = true;
			} else if (tag === "table") {
				flush();
				grids.push(new Grid());
			} else if (tag === "td" || tag === "th") {
				flush();
				const grid = grids.at(-1);
				if (grid) grid.span = Number(a.colspan) || 1;
			}
		},
		close(tag) {
			if (BLOCKS.has(tag)) flush();
			else if (isTitle(tag)) {
				flush();
				title = false;
			} else if (tag === "li") {
				flush();
				item = false;
			} else if (tag === "td" || tag === "th") {
				flush();
				grids.at(-1)?.endCell();
			} else if (tag === "tr") grids.at(-1)?.endRow();
			else if (tag === "table") {
				flush();
				const done = grids.pop()?.table() ?? "";
				const outer = grids.at(-1);
				if (outer) outer.add(done);
				// Emails and old pages use tables only to place things: one cell is no table.
				else if (done.includes(" | ")) paper.add("table", done);
				else paper.add("text", done.replace(/^\| | \|$|\n\| --- \|/gm, ""));
			}
		},
	});
	flush();
	return paged(paper.blocks);
}

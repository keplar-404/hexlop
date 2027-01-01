// Word files: the text as if every tracked change was accepted, with the page breaks Word itself saved.
import { walk } from "../walk";
import { chart } from "./chart";
import { Grid, newPaper, type Paper, roughPages } from "./paper";
import { links, namesOf, xmlOf } from "./parcel";

// Deleted or moved away, a second way to draw the same, and the codes of fields.
const SKIP = ["w:del", "w:moveFrom", "mc:Fallback", "w:instrText", "w:delText"];

/** The styles that make a heading, in whatever language Word speaks. */
function headingStyles(xml: string) {
	const out = new Set<string>();
	let id = "";
	walk(xml, {
		open(tag, a) {
			const value = (a["w:val"] ?? "").toLowerCase();
			if (tag === "w:style") id = a["w:styleId"];
			if (tag === "w:name" && /^(heading |title$)/.test(value)) out.add(id);
			if (tag === "w:outlineLvl" && value !== "9") out.add(id);
		},
	});
	return out;
}

/** One part of the file: its text, or a header or its notes. */
function readPart(zip: Uint8Array, path: string, titles: Set<string>) {
	const xml = xmlOf(zip, path);
	const to = links(zip, path);
	const saved = xml.includes("<w:lastRenderedPageBreak");
	const paper = newPaper();
	// A text box is a paragraph inside a paragraph, and a table can stand in a cell.
	const paras: { text: string; style: string; list: boolean }[] = [];
	const grids: Grid[] = [];
	const say = (text: string) => {
		const para = paras.at(-1);
		if (para) para.text += text;
	};
	walk(xml, {
		skip: SKIP,
		text: say,
		open(tag, a) {
			const para = paras.at(-1);
			const grid = grids.at(-1);
			const value = a["w:val"];
			if (tag === "w:p") paras.push({ text: "", style: "", list: false });
			else if (tag === "w:pStyle" && para) para.style = value;
			else if (tag === "w:numPr" && para) para.list = true;
			else if (tag === "w:tab" && para?.text) say(" ");
			else if (tag === "w:noBreakHyphen") say("-");
			else if (tag === "w:footnoteReference" || tag === "w:endnoteReference")
				say(`[^${a["w:id"]}]`);
			else if (tag === "w:br") {
				if (a["w:type"] === "page" && !saved) paper.page++;
				say("\n");
			} else if (tag === "w:lastRenderedPageBreak") paper.page++;
			else if (tag === "w:tbl") grids.push(new Grid());
			else if (tag === "w:gridSpan" && grid) grid.span = Number(value) || 1;
			else if (tag === "w:vMerge" && grid) grid.above = value !== "restart";
			else if (tag === "a:blip") paper.picture(to.get(a["r:embed"]));
			else if (tag === "v:imagedata") paper.picture(to.get(a["r:id"]));
			else if (tag === "c:chart")
				paper.add("table", chart(xmlOf(zip, to.get(a["r:id"]) ?? "")));
		},
		close(tag) {
			if (tag === "w:p") {
				const { text = "", style = "", list } = paras.pop() ?? {};
				const line = list && text.trim() ? `- ${text.trim()}` : text;
				const grid = grids.at(-1);
				if (grid) grid.add(line);
				else paper.add(titles.has(style) ? "title" : "text", line);
			} else if (tag === "w:tc") grids.at(-1)?.endCell();
			else if (tag === "w:tr") grids.at(-1)?.endRow();
			else if (tag === "w:tbl") {
				const done = grids.pop()?.table() ?? "";
				const outer = grids.at(-1);
				// Its words belong to the cell it stands in.
				if (outer) outer.add(done);
				else paper.add("table", done);
			}
		},
	});
	return paper;
}

export function word(zip: Uint8Array): Paper {
	const titles = headingStyles(xmlOf(zip, "word/styles.xml"));
	const main = readPart(zip, "word/document.xml", titles);
	const paper = main.page === 1 ? roughPages(main) : main;
	const edges = namesOf(zip).filter((n) =>
		/^word\/(header|footer|footnotes|endnotes)[^/]*\.xml$/.test(n),
	);
	// Lines at the top and bottom of pages are the same on each: once is enough.
	for (const path of edges)
		for (const b of readPart(zip, path, titles).blocks)
			if (!paper.blocks.some((x) => x.text === b.text))
				paper.blocks.push({ ...b, page: paper.blocks.at(-1)?.page ?? 1 });
	return paper;
}

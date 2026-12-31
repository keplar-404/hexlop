// Texts and slides of LibreOffice and OpenOffice, which share one way of writing. Their sheets: workbook.ts.
import { walk } from "../walk";
import { Grid, newPaper, type Paper, roughPages } from "./paper";
import { xmlOf } from "./parcel";

const SKIP = ["text:tracked-changes", "office:annotation", "text:ruby-text"];

export function openDocument(zip: Uint8Array): Paper {
	const paper = newPaper();
	const paras: string[] = [];
	const grids: Grid[] = [];
	let slide = 0;
	let title = false;
	const say = (text: string) => {
		if (paras.length) paras[paras.length - 1] += text;
	};
	walk(xmlOf(zip, "content.xml"), {
		skip: SKIP,
		text: say,
		open(tag, a) {
			const grid = grids.at(-1);
			if (tag === "text:p" || tag === "text:h") paras.push("");
			else if (tag === "text:s" || tag === "text:tab") say(" ");
			else if (tag === "text:line-break") say("\n");
			// The program notes here where it last ended a page.
			else if (tag === "text:soft-page-break") paper.page++;
			else if (tag === "draw:page") paper.page = ++slide;
			else if (tag === "draw:frame")
				title = a["presentation:class"] === "title";
			else if (tag === "draw:image") paper.picture(a["xlink:href"]);
			else if (tag === "table:table") grids.push(new Grid());
			else if (tag === "table:table-cell" && grid)
				grid.span =
					Number(
						a["table:number-columns-spanned"] ??
							a["table:number-columns-repeated"],
					) || 1;
		},
		close(tag) {
			const grid = grids.at(-1);
			if (tag === "text:p" || tag === "text:h") {
				const text = paras.pop() ?? "";
				if (grid) grid.add(text);
				else paper.add(title || tag === "text:h" ? "title" : "text", text);
			} else if (tag === "draw:frame") title = false;
			else if (tag === "table:table-cell") grid?.endCell();
			else if (tag === "table:table-row") grid?.endRow();
			else if (tag === "table:table") {
				const done = grids.pop()?.table() ?? "";
				const outer = grids.at(-1);
				if (outer) outer.add(done);
				else paper.add("table", done);
			}
		},
	});
	return paper.page === 1 && !slide ? roughPages(paper) : paper;
}

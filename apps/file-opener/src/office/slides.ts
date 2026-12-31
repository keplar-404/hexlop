// PowerPoint: slide by slide, with its tables, charts and the speaker's notes.
import { walk } from "../walk";
import { chart } from "./chart";
import { Grid, newPaper, type Paper } from "./paper";
import { links, xmlOf } from "./parcel";

// The notes page repeats the slide's number, date and edges.
const FURNITURE = ["sldNum", "dt", "ftr", "hdr"];

/** The words of a drawn diagram (SmartArt), which are in a part of their own. */
function diagram(xml: string) {
	const words: string[] = [];
	walk(xml, { text: (said) => said.trim() && words.push(said.trim()) });
	return words.join("\n");
}

type Open = ReturnType<typeof newPaper>;

function readSlide(zip: Uint8Array, path: string, paper: Open, notes: boolean) {
	const to = links(zip, path);
	let shape: string[] = [];
	let kind = "";
	let line = "";
	let grid: Grid | null = null;
	let covered = false;
	walk(xmlOf(zip, path), {
		skip: ["mc:Fallback"],
		text(said) {
			line += said;
		},
		open(tag, a) {
			if (tag === "p:sp") {
				shape = [];
				kind = "";
			} else if (tag === "p:ph") kind = a.type ?? "";
			else if (tag === "a:p") line = "";
			else if (tag === "a:br") line += "\n";
			else if (tag === "a:tbl") grid = new Grid();
			else if (tag === "a:tc" && grid) {
				// The places a wide cell covers come as cells of their own; the wide one filled them already.
				covered = a.hMerge === "1";
				grid.above = a.vMerge === "1";
				grid.span = Number(a.gridSpan) || 1;
			} else if (tag === "a:blip") paper.picture(to.get(a["r:embed"]));
			else if (tag === "c:chart")
				paper.add("table", chart(xmlOf(zip, to.get(a["r:id"]) ?? "")));
			else if (tag === "dgm:relIds")
				paper.add("text", diagram(xmlOf(zip, to.get(a["r:dm"]) ?? "")));
		},
		close(tag) {
			if (tag === "a:p") {
				if (grid) grid.add(line);
				else if (line.trim()) shape.push(line.trim());
			} else if (tag === "a:tc" && !covered) grid?.endCell();
			else if (tag === "a:tr") grid?.endRow();
			else if (tag === "a:tbl") {
				paper.add("table", grid?.table() ?? "");
				grid = null;
			} else if (tag === "p:sp" && !FURNITURE.includes(kind)) {
				const text = shape.join("\n");
				if (notes) paper.add("text", text && `Speaker notes: ${text}`);
				else
					paper.add(/^(title|ctrTitle)$/.test(kind) ? "title" : "text", text);
			}
		},
	});
}

export function slides(zip: Uint8Array): Paper {
	const to = links(zip, "ppt/presentation.xml");
	const paper = newPaper();
	paper.page = 0;
	walk(xmlOf(zip, "ppt/presentation.xml"), {
		open(tag, a) {
			const path = to.get(a["r:id"]);
			if (tag !== "p:sldId" || !path) return;
			paper.page++;
			readSlide(zip, path, paper, false);
			for (const other of links(zip, path).values())
				if (other.includes("notesSlide")) readSlide(zip, other, paper, true);
		},
	});
	return paper;
}

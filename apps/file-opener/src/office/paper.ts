// What is read out of an Office file: its blocks, its pictures, and a table while it is read cell by cell.
import type { Block } from "@repo/shared/library-split";
import { toTable } from "../table";
import { paged } from "../text";

/** A picture inside a file, the page it stands on, and how many blocks come before it. */
type Picture = { page: number; path: string; after: number };
export type Paper = { blocks: Block[]; pictures: Picture[] };

// Photos and scans. Drawings (.emf, .svg) are left out: nobody's text is only in there.
const CAN_DRAW = /\.(png|jpe?g|gif|bmp|tiff?|webp|heic|avif)$/i;

export const newPaper = () => ({
	blocks: [] as Block[],
	pictures: [] as Picture[],
	page: 1,
	add(kind: Block["kind"], text: string) {
		const said = text.trim();
		if (!said) return;
		const line =
			kind === "title" ? `# ${said.replace(/\s*\n\s*/g, " ")}` : said;
		this.blocks.push({ page: this.page, kind, text: line });
	},
	/** A logo that stands on every slide is read once. */
	picture(path = "") {
		if (!CAN_DRAW.test(path) || this.pictures.some((p) => p.path === path))
			return;
		this.pictures.push({ page: this.page, path, after: this.blocks.length });
	},
});

/** For a file that doesn't say where its pages end: pages by the length of the text. */
export function roughPages({ blocks: all, pictures }: Paper): Paper {
	const blocks = paged(all);
	return {
		blocks,
		pictures: pictures.map((p) => ({
			...p,
			page: blocks[p.after - 1]?.page ?? 1,
		})),
	};
}

export class Grid {
	rows: string[][] = [];
	private row: string[] = [];
	private cell: string[] = [];
	/** How many columns the cell covers, and whether it goes on from the row above. */
	span = 1;
	above = false;

	add(text: string) {
		if (text.trim()) this.cell.push(text.trim());
	}
	/** The words of a merged cell stand in every place it covers. */
	endCell(times = this.span) {
		const up = this.above && this.rows.at(-1)?.[this.row.length];
		const text = up || this.cell.join(" ");
		for (let i = 0; i < Math.min(times, 200); i++) this.row.push(text);
		this.cell = [];
		this.span = 1;
		this.above = false;
	}
	endRow() {
		if (this.row.length) this.rows.push(this.row);
		this.row = [];
	}
	/** Every row as wide as the widest: a table with gaps can't be read. */
	table() {
		this.endRow();
		const wide = this.rows.reduce((n, r) => Math.max(n, r.length), 0);
		const full = this.rows.filter((r) => r.some(Boolean));
		return full.length
			? toTable(full.map((r) => [...r, ...Array(wide - r.length).fill("")]))
			: "";
	}
}

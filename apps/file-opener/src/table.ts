// Tables of Excel and CSV: each with its sheet and place, so an answer can say where.
import type { Block } from "@repo/shared/library-split";
import Papa from "papaparse";

/** A bigger table is data, not reading matter: its columns are described and its first rows kept. */
const MAX_ROWS = 5000;
const KEPT = 200;

const column = (i: number): string =>
	(i > 25 ? column(Math.floor(i / 26) - 1) : "") +
	String.fromCharCode(65 + (i % 26));

/** At most 15 digits, as Excel keeps them: 0.1 + 0.2 is 0.3 there. Never as "1e-7". */
export function exact(x: number) {
	const s = String(Number(x.toPrecision(15)));
	return s.includes("e-") ? x.toFixed(20).replace(/0+$/, "") : s;
}

/** A Markdown table; a line break or a bar inside a cell would break it. */
export function toTable(rows: string[][]) {
	const lines = rows.map((r) => {
		const cells = r.map((c) =>
			c
				.replace(/[\r\n]+/g, " ")
				.replaceAll("|", "\\|")
				.trim(),
		);
		return `| ${cells.join(" | ")} |`;
	});
	lines.splice(1, 0, `| ${rows[0].map(() => "---").join(" | ")} |`);
	return lines.join("\n");
}

function about(name: string, cells: string[]) {
	const full = cells.filter(Boolean);
	const numbers = full.map((c) => Number(c.replaceAll(",", "")));
	if (full.length && !numbers.some(Number.isNaN)) {
		const low = numbers.reduce((a, b) => Math.min(a, b));
		const high = numbers.reduce((a, b) => Math.max(a, b));
		const sum = numbers.reduce((a, b) => a + b);
		return `- ${name}: ${full.length} numbers, lowest ${exact(low)}, highest ${exact(high)}, sum ${exact(sum)}`;
	}
	const kinds = new Set(full);
	const like = [...kinds].slice(0, 5).join(", ");
	return `- ${name}: ${full.length} filled, ${kinds.size} different, like ${like}`;
}

/** One table; `top` is its first row in the sheet, from 0. */
function table(sheet: string, rows: string[][], top: number, page: number) {
	let left = Number.POSITIVE_INFINITY;
	let right = 0;
	for (const r of rows)
		for (let x = 0; x < r.length; x++)
			if (r[x]) {
				left = Math.min(left, x);
				right = Math.max(right, x);
			}
	const last = top + rows.length;
	const title = sheet
		? `Sheet "${sheet}", ${column(left)}${top + 1}:${column(right)}${last}`
		: `Rows ${top + 1} to ${last}`;
	const out: Block[] = [{ page, kind: "title", text: `# ${title}` }];
	const [head, ...rest] = rows;
	const wide = Array.from({ length: right - left + 1 }, (_, i) => left + i);
	const big = rows.length > MAX_ROWS;
	if (big) {
		const lines = wide.map((x) =>
			about(
				head[x] || column(x),
				rest.map((r) => r[x] ?? ""),
			),
		);
		const note = `This table has ${rest.length} rows. Only its first ${KEPT} are searchable; the rest is summed up here.`;
		out.push({ page, kind: "text", text: [note, ...lines].join("\n") });
	}
	// The row's number in the sheet goes with it: long tables are cut into parts later.
	const numbered = (big ? rows.slice(0, KEPT + 1) : rows).map((r, y) => [
		y ? String(top + y + 1) : "Row",
		...wide.map((x) => r[x] ?? ""),
	]);
	out.push({ page, kind: "table", text: toTable(numbered) });
	return out;
}

/** The tables of one sheet: an empty row ends a table, because sheets often hold several. */
export function tables(sheet: string, rows: string[][], page: number) {
	const out: Block[] = [];
	let from = 0;
	for (let y = 0; y <= rows.length; y++) {
		if (rows[y]?.some(Boolean)) continue;
		if (y > from) out.push(...table(sheet, rows.slice(from, y), from, page));
		from = y + 1;
	}
	return out;
}

/** What separates the cells: the sign the first line has most of. Later lines may hold "1,5" as a number. */
function delimiterOf(text: string) {
	const first = text.match(/\S.*/)?.[0] ?? "";
	const count = (sign: string) => first.split(sign).length;
	return [",", ";", "\t", "|"].reduce((a, b) => (count(b) > count(a) ? b : a));
}

export function csvBlocks(text: string) {
	const { data } = Papa.parse<string[]>(text, { delimiter: delimiterOf(text) });
	return tables(
		"",
		data.map((r) => r.map((c) => c.trim())),
		1,
	);
}

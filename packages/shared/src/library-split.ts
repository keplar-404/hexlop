// Cuts what the readers saw on the pages into passages: small enough to find, whole enough to understand.

// 0-1000 on each side, whatever the page's real size: [left, top, right, bottom].
export type Box = [number, number, number, number];
export type Block = {
	page: number;
	kind: "title" | "text" | "table";
	text: string;
	box?: Box;
	unsure?: boolean;
	/** The line at the top or bottom of every page. */
	edge?: boolean;
};
export type Mark = { page: number; box: Box };
export type Passage = {
	n: number;
	page: number;
	heading: string;
	text: string;
	marks: Mark[];
	unsure: boolean;
};

type Open = Omit<Passage, "n" | "heading">;

const MAX = 1_600;

const columns = (table: string) =>
	(table.split("\n", 1)[0].match(/(?<!\\)\|/g) ?? []).length;

// A long run of text, cut at a line, else a sentence, else a word, else anywhere.
function pieces(text: string): string[] {
	const out: string[] = [];
	let rest = text;
	while (rest.length > MAX) {
		const head = rest.slice(0, MAX);
		const at = [/\n(?=[^\n]*$)/, /[.!?。]\s(?=[^.!?。]*$)/, /\s(?=\S*$)/]
			.map((r) => head.search(r))
			.find((i) => i > MAX / 2);
		const cut = at === undefined ? MAX : at + 1;
		out.push(rest.slice(0, cut).trim());
		rest = rest.slice(cut);
	}
	return [...out, rest.trim()].filter(Boolean);
}

// A big table in parts; each part repeats the header, or its numbers would mean nothing.
function tableParts(table: string): string[] {
	if (table.length <= MAX) return [table];
	const [head = "", line = "", ...rows] = table.split("\n");
	if (!/^\|[\s:|-]+\|$/.test(line)) return pieces(table);
	const parts: string[] = [];
	let part: string[] = [];
	let size = 0;
	for (const row of rows) {
		if (part.length && size + row.length > MAX) {
			parts.push([head, line, ...part].join("\n"));
			part = [];
			size = 0;
		}
		part.push(row);
		size += row.length;
	}
	if (part.length) parts.push([head, line, ...part].join("\n"));
	return parts;
}

// A table that goes on over the page: its rows join the table before.
function joinTables(blocks: Block[]): (Block & { more: Mark[] })[] {
	const out: (Block & { more: Mark[] })[] = [];
	for (const b of blocks) {
		const last = out.at(-1);
		const lastPage = last?.more.at(-1)?.page ?? last?.page;
		if (
			last?.kind === "table" &&
			b.kind === "table" &&
			lastPage !== undefined &&
			b.page === lastPage + 1 &&
			columns(last.text) === columns(b.text)
		) {
			const [head, line, ...rows] = b.text.split("\n");
			// The next page's first row is a header only when it repeats the first one.
			const same = head === last.text.split("\n", 1)[0];
			const isRule = /^\|[\s:|-]+\|$/.test(line ?? "");
			last.text = [
				last.text,
				...(same ? [] : [head]),
				...(isRule ? rows : [line, ...rows]),
			].join("\n");
			last.unsure ||= b.unsure;
			if (b.box) last.more.push({ page: b.page, box: b.box });
		} else out.push({ ...b, more: [] });
	}
	return out;
}

export function toPassages(blocks: Block[]): Passage[] {
	const out: Passage[] = [];
	let heading = "";
	let open: Open | null = null;
	const push = (p: Open) => out.push({ n: out.length, heading, ...p });
	const flush = () => {
		if (open?.text) push(open);
		open = null;
	};
	for (const b of joinTables(blocks)) {
		const text = b.text.trim();
		if (!text) continue;
		// A passage stays on its page: a source that opens the page before is a wrong source.
		if (open && open.page !== b.page) flush();
		const marks = [...(b.box ? [{ page: b.page, box: b.box }] : []), ...b.more];
		const unsure = !!b.unsure;
		if (b.kind === "title") {
			flush();
			heading = text.replace(/^#+\s*/, "").slice(0, 300);
		}
		const parts = b.kind === "table" ? tableParts(text) : pieces(text);
		for (const part of parts) {
			const fits: boolean =
				open !== null &&
				b.kind !== "table" &&
				open.text.length + part.length < MAX;
			if (open && fits) {
				open.text += `\n\n${part}`;
				open.marks.push(...marks);
				open.unsure ||= unsure;
				continue;
			}
			flush();
			const next: Open = {
				page: b.page,
				text: part,
				marks: [...marks],
				unsure,
			};
			if (b.kind === "table") push(next);
			else open = next;
		}
	}
	flush();
	return out;
}

// Plain text, Markdown and JSON: no reading model needed.
import type { Block } from "@repo/shared/library-split";

/** Text has no pages; a source still has to say roughly where. About one printed page. */
const PAGE = 3000;

/** null: not text at all. */
export function decode(data: Uint8Array): string | null {
	const [a, b] = data;
	if (a === 0xff && b === 0xfe) return new TextDecoder("utf-16le").decode(data);
	if (a === 0xfe && b === 0xff) return new TextDecoder("utf-16be").decode(data);
	if (data.includes(0)) return null;
	return decodeOld(data);
}

/** UTF-8, or else `label`, or else what Windows programs in the West write. */
// ponytail: other old encodings come out wrong unless the file names them, a real detector when one shows up
export function decodeOld(data: Uint8Array, label = "windows-1252") {
	try {
		return new TextDecoder("utf-8", { fatal: true }).decode(data);
	} catch {
		try {
			return new TextDecoder(label as "windows-1252").decode(data);
		} catch {
			return new TextDecoder("windows-1252").decode(data);
		}
	}
}

/** Gives each block its rough page. */
export function paged(blocks: Block[]) {
	let size = 0;
	return blocks.map((b) => {
		const page = 1 + Math.floor(size / PAGE);
		size += b.text.length;
		return { ...b, page };
	});
}

const kindOf = (part: string): Block["kind"] =>
	/^.*\n[ \t]*\|[-|: ]+\|[ \t]*\n/.test(part) ? "table" : "text";

/** Empty lines part it. A log can be one endless part: cut, so each piece gets its own page. */
export function plain(text: string): Block[] {
	const out: Block[] = [];
	const add = (kind: Block["kind"], said: string) =>
		out.push({ page: 1, kind, text: said });
	for (const raw of text.replace(/\r\n?/g, "\n").split(/\n(?:[ \t]*\n)+/)) {
		let part = raw.replace(/^\n+|\s+$/g, "");
		for (;;) {
			const heading = part.match(/^#{1,6} .*(?:\n|$)/)?.[0];
			if (!heading) break;
			add("title", heading.trim());
			part = part.slice(heading.length);
		}
		if (!part.trim()) continue;
		if (kindOf(part) === "table") add("table", part);
		else
			for (let i = 0; i < part.length; i += PAGE)
				add("text", part.slice(i, i + PAGE));
	}
	return paged(out);
}

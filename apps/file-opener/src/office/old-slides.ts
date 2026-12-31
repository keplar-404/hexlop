// PowerPoint before 2007: records inside records; the text pieces are what we want.
import type { Block } from "@repo/shared/library-split";
import { newPaper } from "./paper";

const SLIDE = 1006;
const LIST = 4080;
const NEXT_SLIDE = 1011;
const MASTER = 1016;
const TEXT_KIND = 3999;
const WIDE = 4000;
const NARROW = 4008;

export function oldSlides(deck: Uint8Array): Block[] {
	const paper = newPaper();
	let listed = 0;
	let drawn = 0;
	let title = false;
	const records = (bytes: Uint8Array, deep: number) => {
		const d = Buffer.from(bytes);
		for (let at = 0; at + 8 <= d.length; ) {
			const head = d.readUInt16LE(at);
			const kind = d.readUInt16LE(at + 2);
			const size = d.readUInt32LE(at + 4);
			const body = d.subarray(at + 8, at + 8 + size);
			at += 8 + size;
			// The list of notes says the same as the notes themselves.
			if (kind === LIST && head >> 4 === 2) continue;
			if (kind === NEXT_SLIDE) paper.page = ++listed;
			if (kind === SLIDE) paper.page = ++drawn;
			if (kind === TEXT_KIND && body.length >= 4)
				title = [0, 6].includes(body.readUInt32LE(0));
			if (kind === WIDE || kind === NARROW) {
				const text = new TextDecoder(
					kind === WIDE ? "utf-16le" : "windows-1252",
				)
					.decode(body)
					.replace(/[\r\v]/g, "\n");
				// "*" stands where the program puts the slide's number.
				if (text.trim() !== "*") paper.add(title ? "title" : "text", text);
			}
			if ((head & 15) === 15 && deep < 32 && kind !== MASTER)
				records(body, deep + 1);
		}
	};
	records(deck, 0);
	// First come all slides' own words, then what is drawn on them: put each slide's together, once.
	const seen = new Set<string>();
	return paper.blocks
		.filter((b) => {
			const key = `${b.page} ${b.kind} ${b.text}`;
			return !seen.has(key) && seen.add(key);
		})
		.sort((a, b) => a.page - b.page);
}

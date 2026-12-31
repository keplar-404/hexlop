// Never trusts the reading model alone: compares what it read with the text the file itself holds.
import type { Block } from "@repo/shared/library-split";

// Chinese, Japanese and Korean have no spaces: each sign counts as a word.
const WORD =
	/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]|(?:(?![\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af])\p{L}){3,}/gu;
const NUMBER = /\d(?:[\d.,'’]*\d)?/g;
// Signs that a file's hidden text is broken: replacement marks and private signs.
const BROKEN = /[\ufffd\ue000-\uf8ff]/g;

const numbers = (text: string) =>
	(text.match(NUMBER) ?? []).map((n) => n.replace(/\D/g, ""));
const tokens = (text: string) => [
	...(text.toLowerCase().match(WORD) ?? []),
	...numbers(text),
];
export const textOf = (blocks: Block[]) => blocks.map((b) => b.text).join("\n");

// The share of `wanted` that is in `got`.
export function seen(wanted: string, got: string) {
	const left = new Map<string, number>();
	for (const t of tokens(got)) left.set(t, (left.get(t) ?? 0) + 1);
	const want = tokens(wanted);
	const hits = want.filter((t) => {
		const n = left.get(t) ?? 0;
		left.set(t, n - 1);
		return n > 0;
	});
	return hits.length / Math.max(1, want.length);
}
export const agree = (a: string, b: string) => Math.min(seen(a, b), seen(b, a));

export const usable = (own: string) =>
	tokens(own).length >= 20 &&
	(own.match(BROKEN)?.length ?? 0) < own.length / 50;

// A number nothing else confirms is marked: a wrong digit is the worst mistake here.
export function doubt(blocks: Block[], other: string): Block[] {
	const known = new Set(numbers(other));
	return blocks.map((b) =>
		numbers(b.text).some((n) => !known.has(n)) ? { ...b, unsure: true } : b,
	);
}

const PAGE_NUMBER =
	/(?<!\p{L})(page|seite|página|pagina|p\.)\s*\d+(\s*(of|von|de|sur|di|\/)\s*\d+)?|^[\s\d/–—-]+$/giu;
// The same line at the top or bottom of every page is kept once; its page number doesn't make it new. Any
// other number does: on forms and invoices the line on top holds the one number people ask for.
export function withoutRepeats(blocks: Block[]) {
	const met = new Set<string>();
	return blocks.filter((b) => {
		if (!b.edge) return true;
		const line = b.text.replace(PAGE_NUMBER, "").replace(/\s+/g, "");
		if (!line || met.has(line)) return false;
		met.add(line);
		return true;
	});
}

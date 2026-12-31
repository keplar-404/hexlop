// RTF: text with commands like \par in it, and groups in { }.
import type { Block } from "@repo/shared/library-split";
import { paged } from "../text";
import { Grid, newPaper } from "./paper";

// Groups that hold no words of the text.
const QUIET = new Set(
	"fonttbl colortbl stylesheet info pict object themedata colorschememapping listtable listoverridetable rsidtbl generator datastore latentstyles fldinst revtbl xmlnstbl listtext pntext filetbl bkmkstart bkmkend".split(
		" ",
	),
);
const SIGNS: Record<string, string> = {
	line: "\n",
	tab: " ",
	emdash: "—",
	endash: "–",
	bullet: "•",
	lquote: "'",
	rquote: "'",
	ldblquote: '"',
	rdblquote: '"',
};
// A group's edge, a command with its number, a letter by its code, another sign, or plain letters.
const PIECE =
	/[{}]|\\([a-zA-Z]+)(-?\d+)? ?|\\'([0-9a-fA-F]{2})|\\([^a-zA-Z])|[^{}\\\r\n]+/gs;

export function richText(data: Uint8Array): Block[] {
	const source = Buffer.from(data).toString("latin1");
	const page = source.match(/\\ansicpg(\d+)/)?.[1] ?? "1252";
	const letters = decoder(page);
	const paper = newPaper();
	let grid = new Grid();
	let line = "";
	let old: number[] = [];
	let breaks = false;
	// What holds inside one group and ends with it. `after`: how many letters after a wide one stand for it
	// in old programs.
	let mood = {
		quiet: false,
		title: false,
		table: false,
		gone: false,
		after: 1,
	};
	const moods: (typeof mood)[] = [];
	let skip = 0;

	// Letters of old alphabets can take two codes: put together before other text follows.
	const join = () => {
		if (old.length) line += letters.decode(new Uint8Array(old));
		old = [];
	};
	const say = (text: string) => {
		if (mood.quiet || mood.gone) return;
		join();
		line += text;
	};
	const endLine = () => {
		join();
		if (mood.table) grid.add(line);
		else {
			if (grid.rows.length) {
				paper.add("table", grid.table());
				grid = new Grid();
			}
			paper.add(mood.title ? "title" : "text", line);
		}
		line = "";
	};
	const command = (word: string, number?: number) => {
		if (word === "shptxt") mood.quiet = false;
		else if (word === "uc") mood.after = Math.max(number ?? 1, 0);
		else if (word === "deleted") mood.gone = number !== 0;
		else if (word === "plain") mood.gone = false;
		else if (word === "pard") mood.table = mood.title = false;
		else if (word === "intbl") mood.table = true;
		else if (word === "outlinelevel") mood.title = (number ?? 9) < 9;
		else if (QUIET.has(word)) mood.quiet = true;
		if (mood.quiet || mood.gone) return;
		if (word in SIGNS) say(SIGNS[word]);
		else if (word === "par" || word === "sect") endLine();
		else if (word === "page") {
			endLine();
			paper.page++;
			breaks = true;
		} else if (word === "cell") {
			join();
			grid.add(line);
			grid.endCell();
			line = "";
		} else if (word === "row") grid.endRow();
	};

	PIECE.lastIndex = 0;
	for (let m = PIECE.exec(source); m; m = PIECE.exec(source)) {
		const [all, word, digits, code, sign] = m;
		if (all === "{") moods.push({ ...mood });
		else if (all === "}") {
			join();
			mood = moods.pop() ?? mood;
			skip = 0;
		} else if (word === "bin") PIECE.lastIndex += Math.max(Number(digits), 0);
		else if (word === "u") {
			say(String.fromCharCode(Number(digits) & 0xffff));
			skip = mood.after;
		} else if (word) command(word, digits ? Number(digits) : undefined);
		else if (code) {
			if (skip) skip--;
			else if (!mood.quiet && !mood.gone) old.push(Number.parseInt(code, 16));
		} else if (sign === "*") mood.quiet = true;
		else if (sign === "~") say(" ");
		else if (sign === "\n" || sign === "\r") command("par");
		else if (sign && "\\{}".includes(sign)) say(sign);
		else if (!sign) {
			if (!mood.quiet && !mood.gone)
				for (let i = skip; i < all.length; i++) old.push(all.charCodeAt(i));
			skip = Math.max(0, skip - all.length);
		}
	}
	mood = { ...mood, table: false };
	endLine();
	paper.add("table", grid.table());
	return breaks ? paper.blocks : paged(paper.blocks);
}

function decoder(page: string) {
	const names: Record<string, string> = {
		"932": "shift_jis",
		"936": "gbk",
		"949": "euc-kr",
		"950": "big5",
		"65001": "utf-8",
	};
	try {
		return new TextDecoder((names[page] ?? `windows-${page}`) as "utf-8");
	} catch {
		return new TextDecoder("windows-1252");
	}
}

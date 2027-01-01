import { expect, test } from "bun:test";
import { type Block, toPassages } from "./library-split";

const text = (page: number, t: string, more: Partial<Block> = {}): Block => ({
	page,
	kind: "text",
	text: t,
	box: [0, 0, 1000, 100],
	...more,
});

test("short blocks share a passage; a title starts a new one and names it", () => {
	const p = toPassages([
		text(1, "one"),
		text(1, "two"),
		text(2, "# Costs", { kind: "title" }),
		text(2, "It rose 12%.", { unsure: true }),
	]);
	expect(p.map((x) => x.text)).toEqual([
		"one\n\ntwo",
		"# Costs\n\nIt rose 12%.",
	]);
	expect(p.map((x) => x.heading)).toEqual(["", "Costs"]);
	expect(p.map((x) => x.page)).toEqual([1, 2]);
	expect(p.map((x) => x.unsure)).toEqual([false, true]);
	expect(p[0].marks).toHaveLength(2);
});

test("nothing is lost when a long text is cut, even with no spaces", () => {
	const words = Array.from({ length: 900 }, (_, i) => `w${i}.`).join(" ");
	const cut = toPassages([text(1, words)]);
	expect(cut.length).toBeGreaterThan(1);
	expect(cut.map((x) => x.text).join(" ")).toBe(words);
	const solid = "x".repeat(5_000);
	expect(
		toPassages([text(1, solid)])
			.map((x) => x.text)
			.join(""),
	).toBe(solid);
});

const table = (rows: string[]) =>
	["| Name | Sum |", "| --- | --- |", ...rows].join("\n");

test("every part of a big table keeps the header, and every row stays", () => {
	const rows = Array.from({ length: 300 }, (_, i) => `| row ${i} | ${i} |`);
	const parts = toPassages([text(1, table(rows), { kind: "table" })]);
	expect(parts.length).toBeGreaterThan(1);
	for (const p of parts) expect(p.text.startsWith("| Name | Sum |")).toBe(true);
	const all = parts.flatMap((p) => p.text.split("\n").slice(2));
	expect(all).toEqual(rows);
});

test("a table that goes on over the page is one table, with or without its header again", () => {
	const kind = "table" as const;
	const again = toPassages([
		text(1, table(["| a | 1 |"]), { kind }),
		text(2, table(["| b | 2 |"]), { kind }),
	]);
	expect(again).toHaveLength(1);
	expect(again[0].text).toBe(table(["| a | 1 |", "| b | 2 |"]));
	expect(again[0].marks.map((m) => m.page)).toEqual([1, 2]);
	// The reader took the first row of page 2 for a header: it is a row.
	const bare = toPassages([
		text(1, table(["| a | 1 |"]), { kind }),
		text(2, "| b | 2 |\n| --- | --- |\n| c | 3 |", { kind }),
	]);
	expect(bare[0].text).toBe(table(["| a | 1 |", "| b | 2 |", "| c | 3 |"]));
});

test("a passage never runs over a page break, so its source opens the right page", () => {
	const p = toPassages([text(1, "one"), text(2, "two"), text(2, "three")]);
	expect(p.map((x) => [x.page, x.text])).toEqual([
		[1, "one"],
		[2, "two\n\nthree"],
	]);
});

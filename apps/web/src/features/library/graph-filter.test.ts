import { expect, test } from "bun:test";
import { DEFAULTS, neighbours, toGraph, visible } from "./graph-filter";

const all = toGraph({
	more: false,
	dots: [
		{ id: "file:1", name: "old.pdf", kind: "file", links: 1, at: "2026-01-01" },
		{ id: "file:2", name: "new.pdf", kind: "file", links: 2, at: "2026-02-01" },
		{
			id: "file:3",
			name: "alone.pdf",
			kind: "file",
			links: 0,
			at: "2026-03-01",
		},
		{ id: "a", name: "Acme", kind: "company", links: 3 },
		{ id: "m", name: "Maria", kind: "person", links: 1 },
	],
	lines: [
		{ from: "file:1", to: "a", label: "mentions", fileId: "1", n: 0 },
		{ from: "file:2", to: "a", label: "mentions", fileId: "2", n: 0 },
		{ from: "m", to: "a", label: "works at", fileId: "2", n: 1 },
	],
});
const names = (s: Partial<typeof DEFAULTS>, until?: number) =>
	visible(all, { ...DEFAULTS, ...s }, until).nodes.map((d) => d.name);

test("filters: a kind off, lone dots off, search keeps what a match touches", () => {
	expect(names({})).toHaveLength(5);
	expect(names({ hidden: ["file"] })).toEqual(["Acme", "Maria"]);
	expect(names({ orphans: false })).not.toContain("alone.pdf");
	expect(names({ search: "maria" })).toEqual(["Acme", "Maria"]);
	expect(names({ search: "nothing" })).toEqual([]);
});

test("the time-lapse adds a thing with the first file that names it", () => {
	const until = new Date("2026-01-15").getTime();
	expect(names({}, until)).toEqual(["old.pdf", "Acme"]);
	expect(visible(all, DEFAULTS, until).links).toHaveLength(1);
});

test("a dot lights up itself and what it links to", () => {
	expect([...(neighbours(all.links).get("m") ?? [])]).toEqual(["m", "a"]);
});

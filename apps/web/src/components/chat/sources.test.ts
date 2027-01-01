import { expect, test } from "bun:test";
import type { EveMessage } from "eve/react";
import { domainOf, isBareCite, turnSources } from "./sources";

const tool = (name: string, input: unknown, output?: unknown) =>
	({ type: "tool", state: "completed", name, input, output }) as never;
const found = (...urls: string[]) =>
	tool(
		"web_search",
		{},
		{ results: urls.map((url) => ({ url, title: url, snippet: "s" })) },
	);
const urls = (parts: EveMessage["parts"], reply: string) =>
	turnSources(parts, reply).map((s) => s.url);

test("cited pages first, then opened ones; unused results and unseen links are left out", () => {
	expect(
		urls(
			[
				found("https://a.dev/", "https://b.dev/x", "https://unused.dev"),
				tool("web_fetch", { url: "https://c.dev/doc" }),
			],
			"See [B](https://b.dev/x#top), https://a.dev. And https://made-up.dev",
		),
	).toEqual(["https://b.dev/x", "https://a.dev/", "https://c.dev/doc"]);
});

test("a cited place in the user's files is a source, named as the library", () => {
	const url = "https://app.dev/dh/library/f1/12";
	const place = [{ url, title: "report.pdf, p. 3" }];
	for (const [name, out] of [
		["search_files", { results: place }],
		["read_document", { results: place }],
		["explore_graph", { facts: place }],
		["explore_graph", { path: place }],
		["explore_graph", { error: "not there" }],
	] as const)
		expect(
			urls([tool(name, {}, out)], `It grew [report.pdf p. 3](${url}).`),
		).toEqual("error" in out ? [] : [url]);
	expect(domainOf(url)).toBe("Library");
});

test("one page's address inside another's is not a match", () => {
	expect(urls([found("https://a.dev")], "https://a.dev/other")).toEqual([]);
});

test("only web links become cards", () => {
	expect(
		urls(
			[
				found("javascript:alert(1)"),
				tool("web_fetch", { url: "file:///etc/x" }),
			],
			"javascript:alert(1)",
		),
	).toEqual([]);
});

test("a link that only names its source is just the chip; other words stay in the text", () => {
	const url = "https://www.a.dev/x?q=1";
	for (const words of ["", "1", "[2]", "Source", "a.dev", url])
		expect(isBareCite(words, url)).toBe(true);
	for (const words of ["the release notes", "b.dev", "2026"])
		expect(isBareCite(words, url)).toBe(false);
});

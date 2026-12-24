import { expect, test } from "bun:test";
import { toolGist } from "./tool-gist";

test("the label and the chip don't say the same thing twice", () => {
	expect(toolGist("Fetch https://a.dev/x", { url: "https://a.dev/x" })).toEqual(
		{ title: "Fetch", chip: "https://a.dev/x" },
	);
	expect(
		toolGist("Search the web for “bun $& tips”", { query: "bun $& tips" }),
	).toEqual({ title: "Search the web", chip: "bun $& tips" });
	expect(
		toolGist("Searched tools for mail, found 3", { query: "mail" }).title,
	).toBe("Searched tools, found 3");
	const command = `echo ${"a".repeat(90)}`;
	expect(
		toolGist(`Run \`${command.slice(0, 60)}\` on the computer`, { command }),
	).toEqual({ title: "Run on the computer", chip: command });
});

test("a label without the input keeps its words", () => {
	expect(toolGist("Type into element 3", { text: "hi" })).toEqual({
		title: "Type into element 3",
		chip: "hi",
	});
	expect(toolGist("Turn on the computer", {})).toEqual({
		title: "Turn on the computer",
	});
});

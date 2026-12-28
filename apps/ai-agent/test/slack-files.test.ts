import { expect, test } from "bun:test";
import { savedFiles } from "../agent/lib/saved-file";
import { fromSlack } from "../agent/lib/slack/files";

// The bot's token is sent along with the download.
test("only Slack's own file address gets the bot's token", () => {
	expect(fromSlack("https://files.slack.com/files-pri/T1-F1/a.csv")).toBe(true);
	for (const url of [
		undefined,
		"",
		"http://files.slack.com/a",
		"https://files.slack.com.evil.example/a",
		"https://evil.example/files.slack.com",
		"https://files.slack.com@evil.example/a",
		"https://docs.google.com/document/d/1",
	])
		expect(fromSlack(url)).toBe(false);
});

test("a file the agent only looked at isn't sent back", () => {
	const file = { key: "u/a/c/b/x/a.csv", name: "a.csv", type: "text/csv" };
	expect(savedFiles(file, "view_file")).toEqual([]);
	expect(savedFiles(file, "share_file")).toHaveLength(1);
});

import { expect, test } from "bun:test";
import type { Link } from "@repo/shared/messengers";
import { marked } from "../agent/lib/messenger/push";

const links = [
	{ provider: "telegram", externalId: "42" },
	{ provider: "slack", externalId: "T1:U1" },
] as Link[];
const to = (from: Record<string, unknown>, asks = false) =>
	marked(links, from, asks).map((l) => l.provider);

test("a turn answers where it was asked; a meeting's goes to every messenger", () => {
	expect(to({ telegram: "42" })).toEqual(["telegram"]);
	expect(to({ slackDm: "T1:U1" })).toEqual(["slack"]);
	expect(to({ telegram: "42", slackDm: "T1:U1" })).toEqual([
		"telegram",
		"slack",
	]);
});

test("a website chat's approval goes to every messenger, its replies to none", () => {
	expect(to({ mode: "ask" }, true)).toEqual(["telegram", "slack"]);
	expect(to({ mode: "ask" })).toEqual([]);
});

test("an approval asked in a messenger or a Slack channel goes nowhere else", () => {
	expect(to({ telegram: "42" }, true)).toEqual(["telegram"]);
	expect(to({ slack: "channel" }, true)).toEqual([]);
	expect(to({ telegram: "7" }, true)).toEqual([]);
});

test("an account linked to somebody else since gets nothing", () => {
	expect(to({ telegram: "7", slackDm: "T1:U9" })).toEqual([]);
	expect(to({})).toEqual([]);
});

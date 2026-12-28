import { expect, test } from "bun:test";
import type { Link } from "@repo/shared/messengers";
import { marked } from "../agent/lib/messenger/push";

const links = [
	{ provider: "telegram", externalId: "42" },
	{ provider: "slack", externalId: "T1:U1" },
] as Link[];
const to = (from: Record<string, unknown>) =>
	marked(links, from).map((l) => l.provider);

test("a turn answers where it was asked; a meeting's goes to every messenger", () => {
	expect(to({ telegram: "42" })).toEqual(["telegram"]);
	expect(to({ slackDm: "T1:U1" })).toEqual(["slack"]);
	expect(to({ telegram: "42", slackDm: "T1:U1" })).toEqual([
		"telegram",
		"slack",
	]);
});

test("an account linked to somebody else since gets nothing", () => {
	expect(to({ telegram: "7", slackDm: "T1:U9" })).toEqual([]);
	expect(to({})).toEqual([]);
});

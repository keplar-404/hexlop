import { expect, test } from "bun:test";
import { createHmac } from "node:crypto";
import { buttonBlocks, plainText } from "../agent/lib/slack/blocks";
import { fromSlackApp } from "../agent/lib/slack/signed";
import { isPrivate, read } from "../agent/lib/slack/update";

test("only a fresh request signed by Slack is taken", () => {
	const before = process.env.SLACK_SIGNING_SECRET;
	process.env.SLACK_SIGNING_SECRET = "secret";
	const now = 1_800_000_000_000;
	const signed = (body: string, at = now / 1000, secret = "secret") =>
		new Headers({
			"x-slack-request-timestamp": String(at),
			"x-slack-signature": `v0=${createHmac("sha256", secret).update(`v0:${at}:${body}`).digest("hex")}`,
		});
	expect(fromSlackApp(signed("a"), "a", now)).toBe(true);
	expect(fromSlackApp(signed("a"), "b", now)).toBe(false);
	expect(fromSlackApp(signed("a", now / 1000, "other"), "a", now)).toBe(false);
	expect(fromSlackApp(signed("a", now / 1000 - 301), "a", now)).toBe(false);
	expect(fromSlackApp(new Headers(), "a", now)).toBe(false);
	delete process.env.SLACK_SIGNING_SECRET;
	expect(fromSlackApp(signed("a", now / 1000, ""), "a", now)).toBe(false);
	if (before) process.env.SLACK_SIGNING_SECRET = before;
});

const event = (over: object) =>
	JSON.stringify({
		type: "event_callback",
		event_id: "E1",
		team_id: "T1",
		event: {
			type: "message",
			channel_type: "im",
			channel: "D1",
			user: "U1",
			ts: "1.2",
			text: "hi",
			...over,
		},
	});
const JSON_TYPE = "application/json";

test("a person's private message is ours; a bot's, an edit or a channel's isn't", () => {
	expect(read(event({}), JSON_TYPE)).toMatchObject({ event: { text: "hi" } });
	expect(read(event({ subtype: "file_share" }), JSON_TYPE)).not.toBeNull();
	for (const other of [
		{ bot_id: "B1" },
		{ subtype: "message_changed" },
		{ channel_type: "channel" },
		{ type: "app_mention", channel_type: undefined },
	])
		expect(read(event(other), JSON_TYPE)).toBeNull();
	// Never passed on to eve, which has no access check of ours there.
	expect(isPrivate(event({ bot_id: "B1" }))).toBe(true);
	expect(isPrivate(event({ channel_type: "channel" }))).toBe(false);
	expect(isPrivate("payload=%7B")).toBe(false);
});

test("our buttons are ours, eve's go on", () => {
	const press = (action_id: string) =>
		new URLSearchParams({
			payload: JSON.stringify({
				type: "block_actions",
				team: { id: "T1" },
				user: { id: "U1" },
				channel: { id: "D1" },
				response_url: "https://hooks.slack.com/x",
				message: {},
				actions: [{ action_id, value: "m:ask" }],
			}),
		}).toString();
	const form = "application/x-www-form-urlencoded";
	expect(read(press("hexlop:m:ask"), form)).toMatchObject({
		actions: [{ value: "m:ask" }],
	});
	expect(read(press("eve_input:1"), form)).toBeNull();
	expect(
		read(
			"command=%2Fhexlop&team_id=T1&user_id=U1&channel_id=C1&text=model",
			form,
		),
	).toMatchObject({ text: "model" });
});

test("Slack's text is read as typed, and long menus fit its rows", () => {
	expect(plainText("see <https://a.b/c|a.b/c> &amp; &lt;b&gt;")).toBe(
		"see https://a.b/c & <b>",
	);
	const many = Array.from({ length: 30 }, (_, i) => [
		{ text: `n${i}`, callback_data: `g:${i}` },
	]);
	expect(buttonBlocks(many).map((b) => b.elements.length)).toEqual([
		5, 5, 5, 5, 5, 5,
	]);
});

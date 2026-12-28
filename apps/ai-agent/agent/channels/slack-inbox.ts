import { type Link, linkOf } from "@repo/shared/messengers";
import { settingsPath } from "@repo/shared/paths";
import { slackUser } from "@repo/shared/slack";
import { defineChannel, POST } from "eve/channels";
import { db } from "../lib/db";
import { imageNames } from "../lib/media";
import { flooded, hintDue } from "../lib/messenger/flood";
import { command } from "../lib/messenger/menu";
import { readCapped } from "../lib/read-capped";
import { site } from "../lib/site";
import { slack } from "../lib/slack/api";
import { direct } from "../lib/slack/direct";
import { slackOutlet } from "../lib/slack/outlet";
import { press } from "../lib/slack/press";
import { fromSlackApp } from "../lib/slack/signed";
import { isPrivate, read } from "../lib/slack/update";

const MAX_BODY = 1024 * 1024;

const connect = () => {
	const path = settingsPath("messaging");
	return `Connect your Hexlop account first, then write again: ${site(path) ?? `http://localhost:3000${path}`}`;
};

// Every request of our Slack app comes here. Private messages, /hexlop and our own buttons work like in
// Telegram; the rest (mentions in channels and their buttons) goes on to eve's Slack channel (slack.ts).
export default defineChannel({
	routes: [
		POST("/slack/webhook", async (request, ops) => {
			const raw = await readCapped(request, MAX_BODY);
			if (!raw) return new Response(null, { status: 413 });
			const body = raw.toString();
			if (!fromSlackApp(request.headers, body))
				return new Response(null, { status: 401 });
			const got = read(body, request.headers.get("content-type"));
			if (!got) {
				if (isPrivate(body)) return new Response(null);
				return fetch(new URL("/eve/v1/slack", request.url), {
					method: "POST",
					headers: Object.fromEntries(
						[...request.headers].filter(([name]) =>
							/^(x-slack-|content-type$)/.test(name),
						),
					),
					body,
				});
			}
			const [team, user, channel] =
				"event" in got
					? [got.team_id, got.event.user, got.event.channel]
					: "command" in got
						? [got.team_id, got.user_id, undefined]
						: [got.team.id, got.user.id, got.channel.id];
			const id = slackUser(team, user);
			// Works without an account, unlike an outlet.
			const tell = (text: string) =>
				slack(team, "chat.postMessage", { channel: channel ?? user, text });
			const work = async (link: Link) => {
				if ("event" in got) return direct(link, got, ops);
				if ("actions" in got) return press(link, got, ops);
				const name = got.text.trim().toLowerCase();
				const out = slackOutlet(link);
				if (!(name && (await command(link, out, name, ops))))
					await command(link, out, "menu", ops);
			};
			// Slack wants its answer within 3 seconds, or it sends the same again.
			ops.waitUntil(
				(async () => {
					if (await flooded(`slack:${id}`, tell)) return;
					void imageNames();
					const link = await linkOf(db(), "slack", id);
					if (link) await work(link);
					else if (hintDue(`slack:${id}`)) await tell(connect());
				})().catch(async (e) => {
					console.error("slack request failed", e);
					await tell("Something went wrong. Try again.").catch(() => {});
				}),
			);
			return "command" in got && !got.channel_id.startsWith("D")
				? Response.json({
						response_type: "ephemeral",
						text: "I answered in your private messages with me.",
					})
				: new Response(null);
		}),
	],
});

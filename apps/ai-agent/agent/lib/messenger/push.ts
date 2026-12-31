import { type Link, linksOfUser } from "@repo/shared/messengers";
import { chatPath, settingsPath } from "@repo/shared/paths";
import type { InteractionOpenedData } from "eve/events";
import { agentsOf, currentAgent } from "../addressed-agent";
import { appUserId, db } from "../db";
import { site } from "../site";
import { whereOf } from "../slack/outlet";
import { askedFor } from "./asked";
import type { Button, Outlet } from "./outlet";
import { outletOf } from "./outlets";

type Attributes = Record<string, unknown>;
type Auth = {
	authenticator: string;
	principalId: string;
	attributes: Attributes;
} | null;

// A turn asked on the website. A Slack channel's (`slack`) has its own card, only for the asker.
const fromWebsite = ({ telegram, slackDm, slack }: Attributes) =>
	!(telegram || slackDm || slack);

// Of a user's own links, those the turn is marked with: where it was asked, or all for a meeting's.
// What waits for the user (`asks`) also goes from a website chat to all: they may have left the page.
export const marked = (links: Link[], from: Attributes, asks: boolean) =>
	asks && fromWebsite(from)
		? links
		: links.filter(
				(l) =>
					l.externalId ===
					(l.provider === "slack" ? from.slackDm : from.telegram),
			);

// Where this turn's news goes: messengers still linked to the same user.
export async function targetsOf(auth: Auth | undefined, asks: boolean) {
	const userId = appUserId(auth);
	const from = auth?.attributes ?? {};
	// No database call for the steps of a website chat.
	if (!userId || (!asks && !(from.telegram || from.slackDm))) return [];
	return marked(await linksOfUser(db(), userId), from, asks).map((link) => ({
		link,
		out: outletOf(link, whereOf(from)),
	}));
}

// The agent's name as a first line, when it isn't the one picked in this messenger.
async function speaker(link: Link, chatId: unknown) {
	const agents = await agentsOf(link.userId);
	const agent = agents.find((a) => a.id === chatId);
	return agent && agent.id !== currentAgent(agents, link.agentId)?.id
		? `**${agent.title}**\n`
		: "";
}

export async function pushReply(
	link: Link,
	out: Outlet,
	chatId: unknown,
	text: string,
) {
	await out.say(`${await speaker(link, chatId)}${text}`);
}

// An approval or question, with a button per option. Typed answers work too (eve matches them).
export async function pushRequest(
	link: Link,
	out: Outlet,
	{ interactionId, request }: InteractionOpenedData,
	call: { name: string; input?: unknown } | undefined,
	chatId: unknown,
) {
	const rows: Button[][] = (request.options ?? []).map((o, i) => [
		{ text: o.label, callback_data: `i:${i}:${interactionId}` },
	]);
	const url =
		request.signIn?.url ??
		(call?.name === "connect_app" ? site(settingsPath("apps")) : null);
	if (url?.startsWith("https://"))
		rows.unshift([{ text: request.signIn ? "Sign in" : "Connect it", url }]);
	// A question can be about the computer (a login, a captcha), which only the website shows.
	const chat = request.kind === "question" && site(chatPath(String(chatId)));
	if (chat) rows.push([{ text: "Open the chat", url: chat }]);
	// What exactly would run: nobody should approve a tool's name alone.
	const asked = askedFor(call);
	const input =
		request.kind === "approval" && asked.input
			? `\n\`\`\`\n${JSON.stringify(asked.input, null, 1).replaceAll("```", "'''").slice(0, 1500)}\n\`\`\``
			: "";
	await out.say(
		`${await speaker(link, chatId)}**${request.title ?? "Your agent asks"}**\n${asked.title ?? request.prompt}${input}`,
		rows,
	);
}

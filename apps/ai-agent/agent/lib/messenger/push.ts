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

// Of a user's own links, those the turn is marked with: where it was asked, or all for a meeting's.
export const marked = (links: Link[], { telegram, slackDm }: Attributes) =>
	links.filter(
		(l) => l.externalId === (l.provider === "slack" ? slackDm : telegram),
	);

// Where this turn's news goes: messengers still linked to the same user.
export async function targetsOf(auth: Auth | undefined) {
	const userId = appUserId(auth);
	const from = auth?.attributes;
	if (!userId || !(from?.telegram || from?.slackDm)) return [];
	return marked(await linksOfUser(db(), userId), from).map((link) => ({
		link,
		out: outletOf(link, whereOf(from)),
	}));
}

// A reply; it says who is speaking when that isn't the agent picked now.
export async function pushReply(
	link: Link,
	out: Outlet,
	chatId: unknown,
	text: string,
) {
	const agents = await agentsOf(link.userId);
	const speaker = agents.find((a) => a.id === chatId);
	const other =
		speaker && speaker.id !== currentAgent(agents, link.agentId)?.id;
	await out.say(other ? `**${speaker.title}**\n${text}` : text);
}

// An approval or question, with a button per option. Typed answers work too (eve matches them).
export async function pushRequest(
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
		`**${request.title ?? "Your agent asks"}**\n${asked.title ?? request.prompt}${input}`,
		rows,
	);
}

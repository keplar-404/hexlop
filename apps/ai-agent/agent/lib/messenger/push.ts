import { type Link, linkOf } from "@repo/shared/messengers";
import { chatPath, settingsPath } from "@repo/shared/paths";
import type { InteractionOpenedData } from "eve/events";
import { agentsOf, currentAgent } from "../addressed-agent";
import { appUserId, db } from "../db";
import { site } from "../site";
import { whereOf } from "../slack/outlet";
import { askedFor } from "./asked";
import type { Button, Outlet } from "./outlet";
import { outletOf } from "./outlets";

type Auth = {
	authenticator: string;
	principalId: string;
	attributes: Record<string, unknown>;
} | null;

// Where this turn was asked from, when that is a messenger still linked to the same user.
export async function askedFrom(auth: Auth | undefined) {
	const { telegram, slackDm } = auth?.attributes ?? {};
	const id = telegram ?? slackDm;
	if (typeof id !== "string") return null;
	const link = await linkOf(db(), telegram ? "telegram" : "slack", id);
	if (!link || link.userId !== appUserId(auth)) return null;
	return { link, out: outletOf(link, whereOf(auth?.attributes)) };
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

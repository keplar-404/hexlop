import { type Link, linkOf } from "@repo/shared/messengers";
import { chatPath, settingsPath } from "@repo/shared/paths";
import type { InteractionOpenedData } from "eve/events";
import { agentsOf, currentAgent } from "../addressed-agent";
import { appUserId, db } from "../db";
import type { SavedFile } from "../files";
import { readSaved } from "../saved-file";
import { site } from "../site";
import { type Button, sendText, telegram } from "./api";

type Auth = {
	authenticator: string;
	principalId: string;
	attributes: Record<string, unknown>;
} | null;

// Where this turn was asked from, when that is Telegram and still linked to the same user.
export async function askedFrom(auth: Auth | undefined) {
	const chatId = auth?.attributes.telegram;
	if (typeof chatId !== "string") return null;
	const link = await linkOf(db(), "telegram", chatId);
	return link && link.userId === appUserId(auth) ? link : null;
}

// A reply; it says who is speaking when that isn't the agent picked now.
export async function pushReply(link: Link, chatId: unknown, text: string) {
	const agents = await agentsOf(link.userId);
	const speaker = agents.find((a) => a.id === chatId);
	const other =
		speaker && speaker.id !== currentAgent(agents, link.agentId)?.id;
	await sendText(
		link.externalId,
		other ? `**${speaker.title}**\n${text}` : text,
	);
}

const MB = 1024 * 1024;
export async function pushFile(link: Link, file: SavedFile, chatId: unknown) {
	// Bots can send files up to 50 MB.
	if (file.size > 50 * MB) {
		const url = site(chatPath(String(chatId)));
		return sendText(
			link.externalId,
			`**${file.name}** is too big for Telegram (over 50 MB). It is in the chat on the website.`,
			url ? [[{ text: "Open the chat", url }]] : undefined,
		);
	}
	const [method, field] =
		/^image\/(jpeg|png|webp)$/.test(file.type) && file.size < 10 * MB
			? ["sendPhoto", "photo"]
			: file.type === "video/mp4"
				? ["sendVideo", "video"]
				: ["sendDocument", "document"];
	const send = async (how: string, as: string, blob: Blob) => {
		const form = new FormData();
		form.set("chat_id", link.externalId);
		form.set(as, blob, file.name);
		await telegram(how, form);
	};
	const blob = new Blob([await readSaved(file)], { type: file.type });
	// A picture with an odd shape is refused as a photo; as a document it always goes.
	await send(method, field, blob).catch((e) => {
		if (method === "sendDocument") throw e;
		return send("sendDocument", "document", blob);
	});
}

// An approval or question, with a button per option. Typed answers work too (eve matches them).
export async function pushRequest(
	link: Link,
	{ interactionId, request }: InteractionOpenedData,
	call: { name: string; input?: unknown } | undefined,
) {
	const rows: Button[][] = (request.options ?? []).map((o, i) => [
		{ text: o.label, callback_data: `i:${i}:${interactionId}` },
	]);
	const url =
		request.signIn?.url ??
		(call?.name === "connect_app" ? site(settingsPath("apps")) : null);
	if (url?.startsWith("https://"))
		rows.unshift([{ text: request.signIn ? "Sign in" : "Connect it", url }]);
	// What exactly would run: nobody should approve a tool's name alone.
	const input =
		request.kind === "approval" && call?.input
			? `\n\`\`\`\n${JSON.stringify(call.input, null, 1).replaceAll("```", "'''").slice(0, 1500)}\n\`\`\``
			: "";
	await sendText(
		link.externalId,
		`**${request.title ?? "Your agent asks"}**\n${request.prompt}${input}`,
		rows,
	);
}

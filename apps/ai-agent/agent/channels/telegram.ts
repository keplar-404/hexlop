import { timingSafeEqual } from "node:crypto";
import {
	type Link,
	linkOf,
	saveLink,
	takeLinkCode,
} from "@repo/shared/messengers";
import { MAX_AUDIO_BYTES } from "@repo/shared/speech";
import { defineChannel, POST } from "eve/channels";
import { addressed, agentsOf, currentAgent } from "../lib/addressed-agent";
import { db } from "../lib/db";
import { imageNames } from "../lib/media";
import { withKept } from "../lib/messenger/content";
import { flooded, hintDue } from "../lib/messenger/flood";
import { command, helpFor } from "../lib/messenger/menu";
import { spoken } from "../lib/messenger/voice";
import { readCapped } from "../lib/read-capped";
import { type Ops, sendToChat } from "../lib/send-to-chat";
import { download, sendText } from "../lib/telegram/api";
import { sentFile } from "../lib/telegram/content";
import { telegramOutlet } from "../lib/telegram/outlet";
import { press } from "../lib/telegram/press";
import { senderOf } from "../lib/telegram/sender";
import { type Message, nameOf, update } from "../lib/telegram/update";

const MAX_BODY = 1024 * 1024;

const fromTelegram = (request: Request) => {
	const secret = process.env.TELEGRAM_WEBHOOK_SECRET_TOKEN;
	const sent = request.headers.get("x-telegram-bot-api-secret-token") ?? "";
	return (
		!!secret &&
		sent.length === secret.length &&
		timingSafeEqual(Buffer.from(sent), Buffer.from(secret))
	);
};

// "/start <code>" from the website's link: joins this Telegram account to the user who made the code.
async function join(message: Message, code: string) {
	const owner = await takeLinkCode(db(), code);
	const chatId = String(message.chat.id);
	if (!owner || !message.from)
		return sendText(
			chatId,
			"That link has expired. Make a new one on the website: Settings > Messaging.",
		);
	await saveLink(db(), {
		provider: "telegram",
		externalId: chatId,
		userId: owner.userId,
		name: nameOf(message.from),
		timezone: owner.timezone,
	});
	// Named, so nobody is tricked into chatting inside someone else's account.
	return sendText(
		chatId,
		`Connected to the Hexlop account **${owner.email}**. Not yours? Send /disconnect.\n\n${helpFor({ typed: (c) => `/${c}` })}`,
	);
}

async function chatWith(link: Link, message: Message, key: string, ops: Ops) {
	const out = telegramOutlet(link);
	let text = message.text ?? message.caption ?? "";
	if (message.voice) {
		const heard = await spoken(
			link.userId,
			await download(message.voice.file_id, MAX_AUDIO_BYTES),
			"ogg",
		);
		if ("error" in heard) return out.say(heard.error);
		text = heard.text;
		await out.say(`*${text}*`);
	}
	const agents = await agentsOf(link.userId);
	const named = addressed(text, agents);
	const agent = named?.agent ?? currentAgent(agents, link.agentId);
	if (!agent)
		return out.say("Open Hexlop on the website once first, then write again.");
	const file = await sentFile(message, link, agent.id);
	if (file && "error" in file) return out.say(file.error);
	const content = await withKept(
		named?.text ?? text,
		file ? [file] : [],
		link.model,
	);
	if (!content.length)
		return out.say("I can read text, photos, files and voice notes.");
	void out.busy().catch(() => {});
	await sendToChat(ops, senderOf(link, agent.id), content, key);
}

// "/model" or "/model@the_bot"; anything else is for the agent. /start without a code: the help.
const typed = (link: Link, text: string | undefined, ops: Ops) => {
	const name = /^\/([a-z]+)(?:@\w+)?(?:\s|$)/i
		.exec(text ?? "")?.[1]
		.toLowerCase();
	return (
		!!name &&
		command(link, telegramOutlet(link), name === "start" ? "help" : name, ops)
	);
};

export default defineChannel({
	routes: [
		POST("/telegram/webhook", async (request, ops) => {
			if (!fromTelegram(request)) return new Response(null, { status: 401 });
			const body = await readCapped(request, MAX_BODY);
			if (!body) return new Response(null, { status: 413 });
			const ok = Response.json({ ok: true });
			const parsed = update.safeParse(JSON.parse(body.toString() || "null"));
			if (!parsed.success) return ok;
			const { update_id, message, callback_query: pressed } = parsed.data;
			const chat = message?.chat ?? pressed?.message?.chat;
			const person = message?.from ?? pressed?.from;
			// Private chats only: in a group, others could use the linked account.
			if (chat?.type !== "private" || person?.id !== chat.id) return ok;
			const chatId = String(chat.id);
			const say = (text: string) => sendText(chatId, text);
			if (await flooded(`telegram:${chatId}`, say)) return ok;
			// Takes seconds the first time; /model needs it.
			void imageNames();
			try {
				const code = /^\/start\s+([\w-]{20,64})$/.exec(
					message?.text ?? "",
				)?.[1];
				if (message && code) await join(message, code);
				else {
					const link = await linkOf(db(), "telegram", chatId);
					if (!link) {
						if (hintDue(`telegram:${chatId}`))
							await say(
								"Hi! Connect your Hexlop account first: on the website, open Settings > Messaging and press Connect Telegram.",
							);
					} else if (pressed) await press(link, pressed, ops);
					else if (message && !(await typed(link, message.text, ops)))
						await chatWith(link, message, `telegram:${update_id}`, ops);
				}
			} catch (e) {
				// Answered 200 all the same: Telegram would send a failing update again and again.
				console.error("telegram update failed", update_id, e);
				await sendText(chatId, "Something went wrong. Try again.").catch(
					() => {},
				);
			}
			return ok;
		}),
	],
});

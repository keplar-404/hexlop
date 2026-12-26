import { type Link, messengerLink } from "@repo/shared/messengers";
import { models } from "@repo/shared/models-list";
import { decideDraft } from "@repo/shared/routine-decide";
import { and, eq } from "drizzle-orm";
import { agentsOf } from "../addressed-agent";
import { db } from "../db";
import { MODES } from "../mode";
import { openInteraction } from "../open-interaction";
import { authOf, type Ops } from "../send-to-chat";
import { telegram } from "./api";
import { MODE_TEXT } from "./menu";
import { senderOf } from "./sender";
import type { Press } from "./update";

const save = (
	link: Link,
	set: Partial<Pick<Link, "agentId" | "mode" | "model">>,
) =>
	db()
		.update(messengerLink)
		.set(set)
		.where(
			and(
				eq(messengerLink.provider, link.provider),
				eq(messengerLink.externalId, link.externalId),
			),
		);

// An approval or question still open in one of this user's own chats, with the button that was pressed.
async function answer(link: Link, data: string, { attachSession }: Ops) {
	const [, index, interactionId] = /^i:(\d+):(.+)$/.exec(data) ?? [];
	const open = interactionId
		? await openInteraction(link.userId, interactionId)
		: null;
	const option = (
		open?.data as {
			request?: { options?: { id: string; label: string }[] };
		} | null
	)?.request?.options?.[Number(index)];
	if (!open?.chatId || !option) return null;
	const sent = await attachSession(open.sessionId)
		.respond([{ interactionId, optionId: option.id }], {
			auth: authOf({
				...senderOf(link, open.chatId),
				issuer: open.issuer,
			}),
		})
		.catch((e: unknown) => {
			console.error("telegram answer not sent", e);
			return null;
		});
	return sent && option.label;
}

async function draft(link: Link, data: string) {
	const [, choice, id] = /^d:([ac]):([\w-]{36})$/.exec(data) ?? [];
	if (!id) return null;
	const done = await decideDraft(
		db(),
		link.userId,
		id,
		choice === "a" ? "approve" : "cancel",
		async (userId, action) => {
			const { Composio } = await import("@composio/core");
			return new Composio().tools.execute(action.tool, {
				userId,
				arguments: action.arguments,
				dangerouslySkipVersionCheck: true,
			});
		},
	);
	if (!done) return null;
	return {
		approved: "Approved. Open the chat on the website to finish it.",
		done: "Approved and done",
		cancelled: "Cancelled",
		failed: `It failed: ${"result" in done ? done.result : ""}`.slice(0, 300),
		pending: "",
	}[done.status];
}

// What a button did, in words; null when it is too late for it.
async function act(link: Link, data: string, ops: Ops) {
	const value = data.slice(2);
	switch (data[0]) {
		case "g": {
			const agent = (await agentsOf(link.userId)).find((a) => a.id === value);
			if (!agent) return null;
			await save(link, { agentId: agent.id });
			return `Now talking to ${agent.title}`;
		}
		case "m": {
			const mode = MODES.find((m) => m === value);
			if (!mode) return null;
			await save(link, { mode });
			return MODE_TEXT[mode];
		}
		case "o": {
			const model = models.find((m) => m.id === value);
			if (!model) return null;
			await save(link, { model: model.id });
			return `Model: ${model.name}`;
		}
		case "i":
			return answer(link, data, ops);
		case "d":
			return draft(link, data);
		default:
			return null;
	}
}

export async function press(link: Link, p: Press, ops: Ops) {
	// Stops the button's spinner; a failure here changes nothing.
	const ack = telegram("answerCallbackQuery", {
		callback_query_id: p.id,
	}).catch(() => {});
	const said = await act(link, p.data ?? "", ops);
	await ack;
	if (!p.message) return;
	// The buttons go, so the same thing can't be pressed twice.
	await telegram("editMessageText", {
		chat_id: link.externalId,
		message_id: p.message.message_id,
		text: `${p.message.text ?? ""}\n\n${said ? `✓ ${said}` : "This was already handled or has expired."}`
			.trim()
			.slice(0, 4096),
	});
}

import type { Link } from "@repo/shared/messengers";
import { decideDraft } from "@repo/shared/routine-decide";
import { agentsOf } from "../addressed-agent";
import { db } from "../db";
import { MODES } from "../mode";
import { openInteraction } from "../open-interaction";
import { authOf, type Ops, type Sender } from "../send-to-chat";
import { MODE_TEXT } from "./menu";
import { type Menu, pressModel } from "./model-menu";
import { save } from "./save-link";

// Who answers: the sender of the messenger the button is in.
type SenderOf = (chatId: string) => Sender;

// An approval or question still open in one of this user's own chats, with the button that was pressed.
async function answer(
	link: Link,
	data: string,
	{ attachSession }: Ops,
	senderOf: SenderOf,
) {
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
				...senderOf(open.chatId),
				issuer: open.issuer,
			}),
		})
		.catch((e: unknown) => {
			console.error("answer not sent", e);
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

// What a button did, in words, or the menu it leads to; null when it is too late for it.
export async function act(
	link: Link,
	data: string,
	ops: Ops,
	senderOf: SenderOf,
): Promise<string | Menu | null> {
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
		case "o":
			return pressModel(link, value);
		case "i":
			return answer(link, data, ops, senderOf);
		case "d":
			return draft(link, data);
		default:
			return null;
	}
}

import { chatPath } from "@repo/shared/paths";
import { toast } from "sonner";
import { refreshAgentRuns, refreshRoutines } from "@/features/routines/data";
import { api, notifyChatsChanged } from "@/lib/api";
import { dropCachedChat, forgetChatCheck } from "@/lib/chat-cache";
import { setUrl } from "@/lib/set-url";
import { isDeadSession } from "./chat-session";
import type { Upload } from "./chat-upload";
import { commandsIn } from "./prompt-commands";

const has = (text: string, name: string) =>
	commandsIn(text).some((c) => c.name === name);
export const isCompact = (text: string) => has(text, "/compact");
export const isClear = (text: string) => has(text, "/clear");
export const CHAT_CLEARED = "hexlop:chat-cleared";

// What the send button says while a message goes out.
export const pendingLabel = (text: string) =>
	isClear(text)
		? "Clearing this chat…"
		: isCompact(text)
			? "Compacting this chat…"
			: "Sending…";

// /clear on the server: the chat's events and its routines' runs. False when it failed.
export async function clearChat(id: string) {
	const res = await api.api.chats[":id"].clear
		.$post({ param: { id } })
		.catch(() => undefined);
	if (!res?.ok) {
		toast.error("Could not clear this chat.");
		return false;
	}
	// Its routines' runs went too: drop their cached chats and refetch the runs once.
	const { chatIds } = await res.json();
	for (const c of [id, ...chatIds]) {
		void dropCachedChat(c);
		forgetChatCheck(c);
	}
	// Its earlier sessions went too: the open chat hides them (past-sessions.tsx).
	void dropCachedChat(`past:${id}`);
	window.dispatchEvent(new CustomEvent(CHAT_CLEARED, { detail: id }));
	if (chatIds.length) {
		refreshAgentRuns(id);
		refreshRoutines();
	}
	return true;
}

// The first message makes the chat row; the URL and the sidebar follow.
export async function newChat(text: string) {
	const res = await api.api.chats
		.$post({ json: { title: text.slice(0, 80) } })
		.catch(() => undefined);
	if (!res?.ok) return undefined;
	const { id } = await res.json();
	setUrl(chatPath(id));
	notifyChatsChanged({ id, title: text.slice(0, 80).trim() });
	return id;
}

// The message with its attachment: the file itself when the model reads it, else only its id.
export function withFile(t: string, file: Upload | undefined, inline: boolean) {
	if (!file) return t;
	const note = `${t}\n\n(Attached ${file.name}, file id \`${file.key}\`.)`;
	return file.read && file.type && inline
		? [
				{ type: "text" as const, text: note },
				{
					type: "file" as const,
					data: file.read,
					mediaType: file.type,
					filename: file.name,
				},
			]
		: inline
			? t
			: note;
}

// An answer to a question or approval that didn't go through.
export function answerFailed(error: unknown) {
	if (isDeadSession(error))
		return void toast.info(
			"This session is no longer running (it was on another computer, or the agent restarted). Send a message to continue the chat.",
		);
	if (!/resuming/.test(String((error as Error)?.message)))
		toast.error("Could not send your answer. Try again.");
	throw error;
}

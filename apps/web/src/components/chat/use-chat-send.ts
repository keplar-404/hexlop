import { useRef, useState } from "react";
import { toast } from "sonner";
import type { useChatAgent } from "@/components/chat/chat-agent";
import type { useChatModels } from "@/components/chat/chat-models";
import type { useChatRows } from "@/components/chat/chat-rows";
import {
	clearChat,
	isClear,
	isCompact,
	newChat,
	pendingLabel,
	withFile,
} from "@/components/chat/chat-send";
import { isDeadSession } from "@/components/chat/chat-session";
import type { useUpload } from "@/components/chat/chat-upload";
import type { usePromptMenu } from "@/components/chat/prompt-menu";

// Sending: /compact and /clear, the first message making the chat, the picks as context,
// and one retry in a new seeded session when the old one is gone.
export function useChatSend({
	chat,
	rowsOf,
	picks,
	menu,
	files,
	chatIdRef,
	setInput,
}: {
	chat: ReturnType<typeof useChatAgent>;
	rowsOf: ReturnType<typeof useChatRows>;
	picks: ReturnType<typeof useChatModels>;
	menu: ReturnType<typeof usePromptMenu>;
	files: ReturnType<typeof useUpload>;
	chatIdRef: React.RefObject<string | undefined>;
	setInput: (v: string) => void;
}) {
	const { agent, savedSessionRef, dead, resuming } = chat;
	const { order, past, setPast, live, empty } = rowsOf;
	const { upload, setUpload } = files;
	// One send at a time: a ref, since state lags a fast double Enter.
	const sending = useRef(false);
	const [pending, setPending] = useState<string>();
	// The model of the last message sent: a failed turn names it and offers a retry.
	const [sentWith, setSentWith] = useState<string>();
	// route "any": this one message may go to any provider, not only the model's pinned one.
	async function send(text: string, extra?: { route: "any" }) {
		if (!text.trim() || resuming || sending.current) return;
		sending.current = true;
		setPending(pendingLabel(text));
		try {
			await sendNow(text, dead, undefined, undefined, extra);
		} finally {
			sending.current = false;
			setPending(undefined);
		}
	}

	async function sendNow(
		text: string,
		dead_ = dead,
		picked?: string[],
		pickedChats?: string[],
		extra?: { route: "any" },
	) {
		if (isCompact(text)) {
			setInput("");
			if (!agent.session || dead_)
				return void toast.info("Nothing to compact yet.");
			return void (await agent.compact().then(
				() => toast.success("Compacting this chat to free its context."),
				() => toast.error("Could not compact this chat."),
			));
		}
		if (isClear(text)) {
			const id = chatIdRef.current;
			setInput("");
			if (!id || empty) return void toast.info("Nothing to clear yet.");
			if (!(await clearChat(id))) return;
			savedSessionRef.current = undefined;
			setPast({ messages: [], order: new Map() });
			agent.newSession();
			return void toast.success("Chat cleared.");
		}
		const t = menu.compose(text.trim());
		const mcp = picked ?? menu.pickedMcp();
		const chats = pickedChats ?? menu.pickedChats();
		menu.clearChips();
		setInput("");
		const reseed = dead_ && chatIdRef.current;
		if (reseed) {
			setPast({ messages: [...past.messages, ...live], order });
			agent.newSession();
		}
		if (!chatIdRef.current) {
			const id = await newChat(t);
			if (!id) return setInput(t);
			chatIdRef.current = id;
		}
		try {
			const file = upload?.state === "done" ? upload : undefined;
			const inline =
				!picks.textOnly &&
				!(file?.type === "application/pdf" && picks.current.pdf === false);
			setSentWith(picks.model);
			await agent.send(withFile(t, file, inline), {
				clientContext: {
					model: picks.model,
					reasoning: picks.effort ?? null,
					mode: picks.mode,
					vision: picks.vision,
					image: picks.image,
					video: picks.video,
					music: picks.music,
					tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
					...(mcp.length ? { mcp } : {}),
					...(chats.length ? { chats } : {}),
					...(reseed ? { reseed } : {}),
					chat: chatIdRef.current,
					...extra,
				},
			});
			if (file) setUpload(undefined);
		} catch (error) {
			// Session gone (other PC or restart): retry once in a new seeded session.
			if (!reseed && isDeadSession(error))
				return sendNow(t, true, mcp, chats, extra);
			setInput(t);
		}
	}

	return { send, pending, sentWith };
}

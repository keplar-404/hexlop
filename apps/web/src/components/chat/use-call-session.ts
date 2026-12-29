import type { SessionStreamEvent } from "eve/client";
import { useEffect, useRef } from "react";
import { useCall } from "@/features/call/store";
import { checkChat, forgetChatCheck, lastLine } from "@/lib/chat-cache";
import { useComputerSession } from "@/lib/chat-ui";
import type { Saved } from "./saved-chat-data";

const EVERY_MS = 4000;
// After hanging up the transcript still goes into the chat.
const AFTER_MS = [3000, 8000, 20_000];

// A call can put the chat's first message in, or start a new session when the old one ended. The open page
// follows only the session it knows, so while its agent is on a call it looks whether there is another.
export function useCallSession(
	id: string,
	saved: Saved | undefined,
	onMoved: () => void,
) {
	const call = useCall();
	const calling = call?.chatId === id && call.state !== "ended";
	// The session the page follows now, also one it started itself.
	const open = useComputerSession();
	const now = useRef({ saved, open, onMoved });
	now.current = { saved, open, onMoved };
	const here = useRef(true);
	useEffect(() => {
		here.current = true;
		return () => {
			here.current = false;
		};
	}, []);

	useEffect(() => {
		if (!calling) return;
		const look = async () => {
			const { saved } = now.current;
			if (!here.current || !saved) return;
			forgetChatCheck(id);
			const events = saved.events as SessionStreamEvent[];
			const { body } = await checkChat(
				id,
				events.length ? lastLine(events) : undefined,
			);
			const sid = "chat" in body && body.chat.eveSessionId;
			const { open, onMoved } = now.current;
			if (!here.current || !sid || sid === open) return;
			if (sid === now.current.saved?.sessionId) return;
			forgetChatCheck(id);
			onMoved();
		};
		const again = () => void look().catch(() => {});
		const timer = setInterval(again, EVERY_MS);
		return () => {
			clearInterval(timer);
			for (const ms of AFTER_MS) setTimeout(again, ms);
		};
	}, [calling, id]);
}

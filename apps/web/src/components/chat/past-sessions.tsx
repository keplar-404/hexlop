"use client";
// A chat's earlier sessions (each replaced after an idle timeout), drawn from their saved events
// like any turn: steps, images, videos and shared files. Read only: they never stream.
import { type UseEveAgentOptions, useEveAgent } from "eve/react";
import { useEffect, useMemo, useState } from "react";
import { AssistantMessage } from "@/components/chat/messages";
import { startOrder } from "@/components/chat/split-turn";
import { UserMessage } from "@/components/chat/user-message";
import { MessageScrollerItem } from "@/components/ui/message-scroller";
import { api } from "@/lib/api";
import { getToken } from "@/lib/auth-client";
import { ChatFace } from "@/lib/avatar";
import { getCachedChat, putCachedChat } from "@/lib/chat-cache";
import { CHAT_CLEARED } from "./chat-send";

type Past = { sessionId: string; events: unknown[] }[];

// Past sessions never change: one fetch per new id, then the IndexedDB copy.
function usePast(chatId: string, ids: readonly string[]) {
	const [past, setPast] = useState<Past>();
	const [cleared, setCleared] = useState(false);
	const key = ids.join(",");
	// /clear wiped them on the server; the ids this chat was opened with are stale.
	useEffect(() => {
		const on = (e: Event) =>
			(e as CustomEvent<string>).detail === chatId && setCleared(true);
		window.addEventListener(CHAT_CLEARED, on);
		return () => window.removeEventListener(CHAT_CLEARED, on);
	}, [chatId]);
	useEffect(() => {
		if (!key) return;
		let live = true;
		const cacheKey = `past:${chatId}`;
		void (async () => {
			const hit = (await getCachedChat(cacheKey)) as unknown as
				| { key: string; sessions: Past }
				| undefined;
			if (hit?.key === key) return live && setPast(hit.sessions);
			const res = await api.api.chats[":id"].past
				.$get({ param: { id: chatId } })
				.catch(() => undefined);
			if (!res?.ok) return;
			const { sessions } = await res.json();
			if (live) setPast(sessions);
			void putCachedChat(cacheKey, { key, sessions } as never);
		})();
		return () => {
			live = false;
		};
	}, [chatId, key]);
	return cleared ? undefined : past;
}

export function PastSessions({
	chatId,
	ids,
}: {
	chatId: string;
	ids: readonly string[];
}) {
	const past = usePast(chatId, ids);
	return past?.map((s, i) => (
		<PastSession
			key={s.sessionId}
			chatId={chatId}
			sessionId={s.sessionId}
			events={s.events}
			// The text-only copy of earlier turns that a new session starts with: the first one
			// has nothing older to show them, the rest repeat what is drawn above.
			imported={i === 0}
		/>
	));
}

function PastSession({
	chatId,
	sessionId,
	events,
	imported,
}: {
	chatId: string;
	sessionId: string;
	events: unknown[];
	imported: boolean;
}) {
	const agent = useEveAgent({
		auth: { bearer: async () => (await getToken()) ?? "" },
		initialSession: { sessionId, streamIndex: 0 },
		initialEvents: events as UseEveAgentOptions["initialEvents"],
		followWhile: () => false,
	});
	const order = startOrder(agent.events);
	// Ids repeat across sessions (turn_0…): prefix them, as routine runs do.
	const messages = useMemo(
		() =>
			agent.messages
				.filter((m) => imported || !m.metadata?.imported)
				.map((m) => ({ ...m, id: `past:${sessionId}:${m.id}` })),
		[agent.messages, sessionId, imported],
	);
	return messages.map((m) => (
		<MessageScrollerItem key={m.id} messageId={m.id}>
			{m.role === "user" ? (
				<UserMessage message={m} />
			) : (
				<ChatFace value={chatId}>
					<AssistantMessage message={m} streaming={false} order={order} />
				</ChatFace>
			)}
		</MessageScrollerItem>
	));
}

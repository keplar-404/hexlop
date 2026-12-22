"use client";

import type { ClientSessionState } from "eve/client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Chat } from "@/components/chat/chat";
import { ChatSkeleton } from "@/components/chat/chat-skeleton";
import {
	checkChat,
	clearChatChecks,
	dropCachedChat,
	getCachedChat,
	lastLine,
} from "@/lib/chat-cache";

type Saved = {
	sessionId: string | null;
	session?: ClientSessionState;
	events: unknown[];
	pastSessions?: string[];
};

// A saved chat's session and events: the IndexedDB copy at once, then what's new from the backend.
// quiet: a run card inside another chat; a missing chat or a failed load just shows nothing.
export function useSavedChat(id: string, quiet = false) {
	const router = useRouter();
	const [saved, setSaved] = useState<Saved>();
	const [failed, setFailed] = useState(false);

	useEffect(() => {
		let live = true;
		(async () => {
			const cached = await getCachedChat(id);
			if (cached && live)
				setSaved({
					sessionId: cached.session.sessionId,
					session: cached.session,
					events: cached.events,
				});
			const res = await checkChat(
				id,
				cached ? lastLine(cached.events) : undefined,
			);
			// Missing, or another user's chat: back to a new chat.
			if (res.status === 404) {
				if (quiet) return;
				clearChatChecks();
				await dropCachedChat(id);
				return router.replace("/dashboard/chat?notfound=1");
			}
			const { body } = res;
			if (!("chat" in body)) throw new Error("Could not load the chat");
			const sid = body.chat.eveSessionId;
			const pastSessions = body.chat.pastSessions;
			if (cached && (!sid || cached.session.sessionId === sid)) {
				if ((body.events.length || pastSessions.length) && live)
					setSaved({
						sessionId: sid,
						events: [...cached.events, ...body.events],
						pastSessions,
					});
				return;
			}
			let { events } = body;
			// The cache's `after` cut the new session short: read it all.
			if (cached) {
				const { body: full } = await checkChat(id);
				if (!("chat" in full)) throw new Error("Could not load the chat");
				events = full.events;
			}
			if (live)
				setSaved({ sessionId: body.chat.eveSessionId, events, pastSessions });
		})().catch(() => live && setFailed(true));
		return () => {
			live = false;
		};
	}, [id, router, quiet]);
	if (failed && !saved && !quiet) throw new Error("Could not load the chat");
	return saved;
}

export function SavedChat({
	id,
	embedded,
}: {
	id: string;
	// Read only, inside the right panel (a routine run).
	embedded?: boolean;
}) {
	const saved = useSavedChat(id);
	if (!saved) return <ChatSkeleton />;
	return (
		<Chat
			embedded={embedded}
			key={`${saved.sessionId}:${saved.events.length}`}
			chatId={id}
			sessionId={saved.sessionId}
			session={saved.session}
			events={saved.events}
			pastSessions={saved.pastSessions}
		/>
	);
}

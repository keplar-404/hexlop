"use client";

import { HOME } from "@repo/shared/paths";
import type { ClientSessionState } from "eve/client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
	checkChat,
	clearChatChecks,
	dropCachedChat,
	getCachedChat,
	lastLine,
} from "@/lib/chat-cache";

// A saved chat's session and events: the IndexedDB copy at once, then what's new from the backend.
// quiet: a run card inside another chat; a missing chat or a failed load just shows nothing.
// version: a higher one loads it again.
export function useSavedChat(id: string, quiet = false, version = 0) {
	const router = useRouter();
	const [saved, setSaved] = useState<Saved>();
	const [failed, setFailed] = useState(false);

	useEffect(() => {
		let live = true;
		(async () => {
			const cached = await getCachedChat(id);
			if (cached && live && !version)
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
				return router.replace(`${HOME}?notfound=1`);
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
	}, [id, router, quiet, version]);
	if (failed && !saved && !quiet) throw new Error("Could not load the chat");
	return saved;
}

export type Saved = {
	sessionId: string | null;
	session?: ClientSessionState;
	events: unknown[];
	pastSessions?: string[];
};

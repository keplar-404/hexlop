"use client";

import { useState } from "react";
import { Chat } from "@/components/chat/chat";
import { ChatSkeleton } from "@/components/chat/chat-skeleton";
import { useSavedChat } from "./saved-chat-data";
import { useCallSession } from "./use-call-session";

export function SavedChat({
	id,
	embedded,
}: {
	id: string;
	// Read only, inside the right panel (a routine run).
	embedded?: boolean;
}) {
	const [version, setVersion] = useState(0);
	const saved = useSavedChat(id, false, version);
	useCallSession(id, embedded ? undefined : saved, () =>
		setVersion((v) => v + 1),
	);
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

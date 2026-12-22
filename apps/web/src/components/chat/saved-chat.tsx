"use client";

import { Chat } from "@/components/chat/chat";
import { ChatSkeleton } from "@/components/chat/chat-skeleton";
import { useSavedChat } from "./saved-chat-data";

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

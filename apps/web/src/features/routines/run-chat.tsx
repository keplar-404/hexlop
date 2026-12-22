"use client";

import { SavedChat } from "@/components/chat/saved-chat";
import { useEditRoutine } from "./routine-current";

export function RunChat({
	routineId,
	chatId,
}: {
	routineId: string;
	chatId: string;
}) {
	useEditRoutine(routineId);
	return <SavedChat id={chatId} />;
}

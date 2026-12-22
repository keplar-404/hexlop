"use client";

import { useEffect, useState } from "react";
import { BotAvatar } from "@/components/bot-avatar";
import { GroupStack } from "@/components/group-stack";
import { Button } from "@/components/ui/button";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@/components/ui/empty";
import type { GroupItem } from "@/features/groups/data";
import { getCachedList } from "@/lib/chat-cache";
import { greeting, SUGGESTIONS } from "./chat-view";

// A new or empty chat: the agent (or the group) greets the user.
export function ChatEmpty({
	group,
	chatId,
	savedChatId,
	avatarRef,
}: {
	group?: GroupItem;
	chatId?: string;
	savedChatId?: string;
	avatarRef?: string | null;
}) {
	// The agent's name for the empty-chat greeting, from the sidebar's cached list.
	const [agentName, setAgentName] = useState("");
	useEffect(() => {
		if (savedChatId)
			void getCachedList().then((l) =>
				setAgentName(l?.find((c) => c.id === savedChatId)?.title ?? ""),
			);
	}, [savedChatId]);
	return (
		<Empty className="h-full">
			<EmptyHeader>
				<EmptyMedia className="[--stack-bg:var(--background)]">
					{group ? (
						<GroupStack
							members={
								group.admin ? [group.admin, ...group.members] : group.members
							}
							size={72}
						/>
					) : (
						<BotAvatar
							chatId={chatId ?? "new"}
							avatar={avatarRef}
							size={88}
							live
							label="Your agent"
						/>
					)}
				</EmptyMedia>
				<EmptyTitle>{greeting()}</EmptyTitle>
				<EmptyDescription>
					{agentName
						? `I'm ${agentName}, your teammate. How can I help you today?`
						: "I'm your teammate. How can I help you today?"}
				</EmptyDescription>
			</EmptyHeader>
		</Empty>
	);
}

// Starter prompts under an empty chat.
export function Suggestions({ onPick }: { onPick: (s: string) => void }) {
	return (
		<div className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap">
			{SUGGESTIONS.map((s) => (
				<Button
					key={s}
					variant="outline"
					size="sm"
					className="shrink-0"
					onClick={() => onPick(s)}
				>
					{s}
				</Button>
			))}
		</div>
	);
}

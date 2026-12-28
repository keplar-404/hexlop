"use client";
import { Maximize2Icon } from "lucide-react";
import { BotAvatar } from "@/components/bot-avatar";
import { useChatAvatarRef } from "@/lib/avatar";
import { HangUpButton, MuteButton } from "./controls";
import { CallTime, statusOf } from "./status";
import { type Call, changeCall } from "./store";
import { CallWave } from "./wave";

// The call as a bar at the top, so the chat behind it can be used.
export function SmallCall({ call }: { call: Call }) {
	const avatar = useChatAvatarRef(call.chatId);
	return (
		<section
			aria-label="Voice call"
			className="fixed top-3 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full border bg-popover py-1.5 pr-1.5 pl-3 text-sm shadow-lg"
		>
			<button
				type="button"
				aria-label="Open the call"
				className="flex items-center gap-2.5 rounded-full pr-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
				onClick={() => changeCall({ small: false })}
			>
				<BotAvatar chatId={call.chatId} avatar={avatar} size={24} />
				<span className="hidden max-w-32 truncate font-medium sm:block">
					{call.name ?? statusOf(call)}
				</span>
				{call.startedAt !== undefined && <CallTime since={call.startedAt} />}
				<CallWave call={call} className="h-6 w-14" />
				<Maximize2Icon className="size-3.5 text-muted-foreground" />
			</button>
			<MuteButton call={call} small />
			<HangUpButton small />
		</section>
	);
}

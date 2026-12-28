"use client";
import { chatIdOf } from "@repo/shared/paths";
import { PhoneIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { useGroups } from "@/features/groups/data";
import { startCall } from "./call";
import { useCall } from "./store";

// Calls the agent whose chat is open. A group has no one voice, so it has no button; one call at a time.
export function CallButton() {
	const chatId = chatIdOf(usePathname());
	const group = useGroups()?.some((g) => g.id === chatId);
	const call = useCall();
	const calling = call && call.state !== "ended";
	if (!chatId || group || calling) return null;
	return (
		<Tooltip>
			<TooltipTrigger
				render={
					<Button
						variant="ghost"
						size="icon-sm"
						aria-label="Call this agent"
						onClick={() => void startCall(chatId)}
					/>
				}
			>
				<PhoneIcon />
			</TooltipTrigger>
			<TooltipContent>Call this agent</TooltipContent>
		</Tooltip>
	);
}

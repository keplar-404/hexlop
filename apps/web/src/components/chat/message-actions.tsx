"use client";
import { CheckIcon, CopyIcon, RotateCwIcon, Volume2Icon } from "lucide-react";
import { useContext, useState } from "react";
import { speak, stopSpeaking } from "@/components/chat/voice";
import { Button } from "@/components/ui/button";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { SendMessage } from "./send-context";

export function Actions({ text, retry }: { text: string; retry?: string }) {
	const send = useContext(SendMessage);
	const [copied, setCopied] = useState(false);
	const btn = (
		label: string,
		icon: React.ReactNode,
		props: React.ComponentProps<typeof Button> = {},
	) => (
		<Tooltip>
			<TooltipTrigger
				render={
					<Button
						variant="ghost"
						size="icon-sm"
						className="size-6 rounded-md text-muted-foreground [&_svg]:size-3.75!"
						aria-label={label}
						{...props}
					/>
				}
			>
				{icon}
			</TooltipTrigger>
			<TooltipContent>{label}</TooltipContent>
		</Tooltip>
	);
	return (
		<div className="flex items-center gap-0.5">
			{btn("Copy", copied ? <CheckIcon /> : <CopyIcon />, {
				onClick: async () => {
					await navigator.clipboard.writeText(text);
					setCopied(true);
					setTimeout(() => setCopied(false), 2000);
				},
			})}
			{send &&
				retry &&
				btn("Try again", <RotateCwIcon />, { onClick: () => send(retry) })}
			{btn("Read aloud", <Volume2Icon />, {
				onClick: () =>
					speechSynthesis.speaking ? stopSpeaking() : speak(text),
			})}
		</div>
	);
}

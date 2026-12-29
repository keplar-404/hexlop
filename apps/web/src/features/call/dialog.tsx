"use client";
import { Minimize2Icon, XIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { BotAvatar } from "@/components/bot-avatar";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogTitle,
} from "@/components/ui/dialog";
import { useChatAvatarRef } from "@/lib/avatar";
import { cn } from "@/lib/utils";
import { hangUp } from "./call";
import { CallControls } from "./controls";
import { SmallCall } from "./small";
import { CallTime, clock, statusOf } from "./status";
import { type Call, changeCall, setCall, useCall } from "./store";
import { CallWave } from "./wave";
import { CallWords } from "./words";

function BigCall({ call }: { call: Call }) {
	const [words, setWords] = useState(false);
	const avatar = useChatAvatarRef(call.chatId);
	const ended = call.state === "ended";
	// Closing the window doesn't hang up: it becomes the small bar.
	const close = () =>
		ended ? setCall(undefined) : changeCall({ small: true });
	return (
		<Dialog open onOpenChange={(open) => open || close()}>
			<DialogContent
				showCloseButton={false}
				className="justify-items-stretch gap-5 pt-10 pb-7 sm:max-w-sm"
			>
				<Button
					variant="ghost"
					size="icon-sm"
					className="absolute top-3 right-3"
					aria-label={ended ? "Close" : "Make the call small"}
					title={ended ? "Close" : "Make the call small"}
					onClick={close}
				>
					{ended ? <XIcon /> : <Minimize2Icon />}
				</Button>
				<div className="relative mx-auto flex size-32 items-center justify-center">
					<span
						aria-hidden
						className={cn(
							"absolute inset-0 rounded-full bg-primary/15 transition-opacity duration-300 motion-safe:animate-pulse",
							call.state === "speaking" ? "opacity-100" : "opacity-0",
						)}
					/>
					<BotAvatar
						chatId={call.chatId}
						avatar={avatar}
						size={104}
						live={!ended}
						asleep={ended}
						state={call.state === "thinking" ? "thinking" : "idle"}
					/>
				</div>
				<div className="text-center">
					<DialogTitle className="text-lg">
						{call.name ?? "Calling your agent"}
					</DialogTitle>
					<DialogDescription
						aria-live="polite"
						className="mt-1.5 flex justify-center gap-1.5"
					>
						{statusOf(call)}
						{call.startedAt !== undefined && " · "}
						{call.lasted !== undefined ? (
							<span className="tabular-nums">{clock(call.lasted)}</span>
						) : (
							call.startedAt !== undefined && (
								<CallTime since={call.startedAt} />
							)
						)}
					</DialogDescription>
				</div>
				{ended ? (
					<p className="text-center text-sm text-muted-foreground">
						{call.why && `${call.why} `}
						{call.lines.some((l) => l.who === "them") &&
							"The transcript is in the chat."}
					</p>
				) : (
					<CallWave call={call} className="h-14 w-full" />
				)}
				{words && <CallWords lines={call.lines} />}
				<CallControls
					call={call}
					words={words}
					onWords={() => setWords((w) => !w)}
				/>
			</DialogContent>
		</Dialog>
	);
}

// The running call over any page of the app: a window, or a small bar to use the chat meanwhile.
export function CallWindow() {
	const call = useCall();
	// Signed out, or left the app: without its buttons the call must not go on listening.
	useEffect(
		() => () => {
			hangUp();
			setCall(undefined);
		},
		[],
	);
	if (!call) return null;
	return call.small ? <SmallCall call={call} /> : <BigCall call={call} />;
}

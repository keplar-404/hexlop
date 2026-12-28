"use client";
import {
	CaptionsIcon,
	MicIcon,
	MicOffIcon,
	PhoneIcon,
	PhoneOffIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { hangUp, startCall, toggleMute } from "./call";
import type { Call } from "./store";

function RoundButton({
	label,
	small,
	className,
	...props
}: { label: string; small?: boolean } & React.ComponentProps<typeof Button>) {
	return (
		<Tooltip>
			<TooltipTrigger
				render={
					<Button
						variant="secondary"
						aria-label={label}
						className={cn(
							"rounded-full",
							small ? "size-8" : "size-12 [&_svg:not([class*='size-'])]:size-5",
							className,
						)}
						{...props}
					/>
				}
			/>
			<TooltipContent>{label}</TooltipContent>
		</Tooltip>
	);
}

const RED = "bg-destructive text-white hover:bg-destructive/85";

export function MuteButton({ call, small }: { call: Call; small?: boolean }) {
	return (
		<RoundButton
			small={small}
			label={call.muted ? "Unmute" : "Mute"}
			aria-pressed={call.muted}
			className={call.muted ? "bg-foreground text-background" : undefined}
			onClick={toggleMute}
		>
			{call.muted ? <MicOffIcon /> : <MicIcon />}
		</RoundButton>
	);
}

export function HangUpButton({ small }: { small?: boolean }) {
	return (
		<RoundButton
			small={small}
			label="Hang up"
			className={RED}
			onClick={() => hangUp()}
		>
			<PhoneOffIcon />
		</RoundButton>
	);
}

export function CallControls({
	call,
	words,
	onWords,
}: {
	call: Call;
	words: boolean;
	onWords: () => void;
}) {
	return (
		<div className="flex items-center justify-center gap-4">
			{call.state !== "ended" && <MuteButton call={call} />}
			<RoundButton
				label={words ? "Hide transcript" : "Show transcript"}
				aria-pressed={words}
				onClick={onWords}
			>
				<CaptionsIcon />
			</RoundButton>
			{call.state === "ended" ? (
				<RoundButton
					label="Call again"
					className="bg-primary text-primary-foreground hover:bg-primary/85"
					onClick={() => void startCall(call.chatId)}
				>
					<PhoneIcon />
				</RoundButton>
			) : (
				<HangUpButton />
			)}
		</div>
	);
}

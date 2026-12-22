"use client";

import {
	ArrowUpIcon,
	LoaderCircleIcon,
	MicIcon,
	SquareIcon,
} from "lucide-react";
import type { useDictation } from "@/components/chat/voice";
import { InputGroupButton } from "@/components/ui/input-group";

// Voice typing: record, then the words go into the prompt.
export function VoiceButton({
	voice,
}: {
	voice: ReturnType<typeof useDictation>;
}) {
	return (
		<InputGroupButton
			type="button"
			size="icon-sm"
			variant={voice.state === "recording" ? "default" : "ghost"}
			className="size-7 rounded-lg"
			aria-pressed={voice.state === "recording"}
			disabled={voice.state === "working"}
			aria-label={
				voice.state === "recording"
					? "Stop and type what I said"
					: "Voice typing"
			}
			title={
				voice.state === "recording"
					? "Stop and type what I said"
					: "Voice typing"
			}
			onClick={voice.toggle}
		>
			{voice.state === "working" ? (
				<LoaderCircleIcon className="animate-spin" />
			) : voice.state === "recording" ? (
				<span aria-hidden className="flex h-3.5 items-center gap-0.5">
					{[0, 150, 300].map((d) => (
						<span
							key={d}
							className="h-full w-0.5 animate-[eq-bounce_900ms_ease-in-out_infinite] rounded-full bg-current"
							style={{ animationDelay: `${d}ms` }}
						/>
					))}
				</span>
			) : (
				<MicIcon />
			)}
		</InputGroupButton>
	);
}

// Send, or Stop while a turn runs and nothing is typed.
export function SendButton({
	running,
	input,
	resuming,
	pending,
	onStop,
}: {
	running: boolean;
	input: string;
	resuming: boolean;
	pending?: string;
	onStop: () => void;
}) {
	return running && !input.trim() ? (
		<InputGroupButton
			type="button"
			size="icon-sm"
			variant="default"
			className="size-7 rounded-lg transition-transform active:scale-95"
			onClick={onStop}
		>
			<SquareIcon />
			<span className="sr-only">Stop</span>
		</InputGroupButton>
	) : (
		<InputGroupButton
			type="submit"
			size="icon-sm"
			variant="default"
			className="size-7 rounded-lg transition-transform enabled:active:scale-95 has-[>svg]:pr-px"
			disabled={!input.trim() || resuming || !!pending}
		>
			{pending ? (
				<LoaderCircleIcon className="animate-spin" />
			) : (
				<ArrowUpIcon />
			)}
			<span className="sr-only">{pending ?? "Send"}</span>
		</InputGroupButton>
	);
}

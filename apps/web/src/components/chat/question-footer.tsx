"use client";

import {
	ChevronDownIcon,
	ChevronUpIcon,
	CornerDownLeftIcon,
	LoaderCircleIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";

// The question card's foot: step between the questions, and Next or Send.
export function QuestionFooter({
	at,
	count,
	go,
	ready,
	sends,
	sending,
}: {
	at: number;
	count: number;
	go: (to: number) => void;
	ready: boolean;
	sends: boolean;
	sending: boolean;
}) {
	return (
		<div className="flex items-center justify-between gap-3 border-t px-2.5 py-2">
			{count > 1 ? (
				<div className="flex items-center gap-0.5 text-xs text-muted-foreground">
					<Button
						type="button"
						size="icon-sm"
						variant="ghost"
						aria-label="Previous question"
						disabled={at === 0 || sending}
						onClick={() => go(at - 1)}
					>
						<ChevronUpIcon />
					</Button>
					<span className="flex tabular-nums">
						<span
							key={at}
							className="animate-in fade-in slide-in-from-bottom-2 motion-reduce:animate-none"
						>
							{at + 1}
						</span>
						<span className="whitespace-pre"> / {count}</span>
					</span>
					<Button
						type="button"
						size="icon-sm"
						variant="ghost"
						aria-label="Next question"
						disabled={at === count - 1 || sending}
						onClick={() => go(at + 1)}
					>
						<ChevronDownIcon />
					</Button>
				</div>
			) : (
				<span />
			)}
			<Button type="submit" size="sm" disabled={!ready || sending}>
				{sending ? "Sending…" : sends ? "Send" : "Continue"}
				{sending ? (
					<LoaderCircleIcon className="animate-spin" />
				) : (
					<CornerDownLeftIcon className="opacity-60" />
				)}
			</Button>
		</div>
	);
}

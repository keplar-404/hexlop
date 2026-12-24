"use client";

import { cn } from "cn";
import { Streamdown } from "streamdown";
import "streamdown/styles.css";
import { SourceLink } from "./source-chip";

// Tables keep readable columns and scroll sideways; a long link is cut, not broken letter by letter.
const TABLES =
	"[&_td]:min-w-24 [&_td]:align-top [&_td_[data-streamdown=link]]:inline-block [&_td_[data-streamdown=link]]:max-w-56 [&_td_[data-streamdown=link]]:truncate [&_td_[data-streamdown=link]]:align-bottom";

// A thin bar after the last word while the agent writes.
const CARET =
	"[&>p:last-child]:after:ml-0.5 [&>p:last-child]:after:inline-block [&>p:last-child]:after:h-[1em] [&>p:last-child]:after:w-0.5 [&>p:last-child]:after:rounded-full [&>p:last-child]:after:bg-foreground [&>p:last-child]:after:align-[-0.15em] [&>p:last-child]:after:content-['']";

// Words come out of a blur as they arrive (Beautiful UI's Streaming Text, drawn by Streamdown).
const BLUR = { animation: "blurIn", duration: 240, stagger: 24 } as const;

// Outside the component, or every new word would rebuild each block.
const PARTS = { a: SourceLink };

// An agent's words, as formatted text. `data-reply`: words picked here can be asked about.
export function ReplyText({
	text,
	streaming = false,
	className,
}: {
	text: string;
	streaming?: boolean;
	className?: string;
}) {
	return (
		<div data-reply>
			<Streamdown
				className={cn(
					"min-w-0 text-base leading-7",
					TABLES,
					streaming && CARET,
					className,
				)}
				components={PARTS}
				animated={BLUR}
				isAnimating={streaming}
			>
				{text}
			</Streamdown>
		</div>
	);
}

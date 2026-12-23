"use client";

import { cn } from "cn";
import { Streamdown } from "streamdown";

// Tables keep readable columns and scroll sideways; a long link is cut, not broken letter by letter.
const TABLES =
	"[&_td]:min-w-24 [&_td]:align-top [&_td_[data-streamdown=link]]:inline-block [&_td_[data-streamdown=link]]:max-w-56 [&_td_[data-streamdown=link]]:truncate [&_td_[data-streamdown=link]]:align-bottom";

// An agent's words, as formatted text.
export function ReplyText({
	text,
	streaming = false,
}: {
	text: string;
	streaming?: boolean;
}) {
	return (
		<Streamdown
			className={cn("min-w-0 text-base leading-7", TABLES)}
			isAnimating={streaming}
		>
			{text}
		</Streamdown>
	);
}

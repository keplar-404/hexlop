"use client";

import { XIcon } from "lucide-react";
import { useState } from "react";

export type Chip = {
	key: string;
	label: string;
	icon: React.ReactNode;
	text: string;
};

// What the user added to this message with @ (apps, servers, chats); x removes one.
export function ChipList({
	chips,
	onRemove,
}: {
	chips: Chip[];
	onRemove: (key: string) => void;
}) {
	return (
		<ul aria-label="Added to this message" className="flex flex-wrap gap-1.5">
			{chips.map((c) => (
				<li
					key={c.key}
					className="flex h-6 animate-[pop-in_180ms_cubic-bezier(0.23,1,0.32,1)_both] items-center gap-1.5 rounded-md border border-primary/25 bg-primary/10 pr-0.5 pl-1.5 text-xs font-medium text-foreground [&_svg]:size-3.5 [&_svg]:text-primary"
				>
					{c.icon}
					{c.label}
					<button
						type="button"
						data-slot="chip-remove"
						aria-label={`Remove ${c.label}`}
						onClick={() => onRemove(c.key)}
						className="flex size-5 items-center justify-center rounded text-muted-foreground hover:bg-primary/15 hover:text-foreground [&_svg]:size-3!"
					>
						<XIcon />
					</button>
				</li>
			))}
		</ul>
	);
}

// The message's chips: added from the @ menu, sent as text in front of the message.
export function useChips(focus: () => void) {
	const [chips, setChips] = useState<Chip[]>([]);
	const picked = (prefix: string) =>
		chips
			.filter((c) => c.key.startsWith(prefix))
			.map((c) => c.key.slice(prefix.length));
	return {
		chips,
		add: (c: Chip) =>
			setChips((cs) => [...cs.filter((x) => x.key !== c.key), c]),
		remove: (key: string) => {
			setChips((cs) => cs.filter((c) => c.key !== key));
			focus();
		},
		dropLast: () => setChips((cs) => cs.slice(0, -1)),
		clear: () => setChips([]),
		compose: (text: string) => chips.map((c) => c.text).join("") + text,
		pickedMcp: () => picked("@mcp:"),
		pickedChats: () => picked("@chat:"),
	};
}

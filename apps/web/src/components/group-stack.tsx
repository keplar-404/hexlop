"use client";

import { useChatAvatarRef } from "@/lib/avatar";
import { BotAvatar } from "./bot-avatar";

function Member({ id, size }: { id: string; size: number }) {
	return <BotAvatar chatId={id} avatar={useChatAvatarRef(id)} size={size} />;
}

// The Admin's crown: gold, three points with round tips.
export function Crown({ className }: { className?: string }) {
	return (
		<svg
			viewBox="0 0 24 16"
			className={`hexlop-crown ${className ?? ""}`}
			aria-hidden
		>
			<defs>
				<linearGradient id="hexlop-crown" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#ffd75e" />
					<stop offset="1" stopColor="#f5a524" />
				</linearGradient>
			</defs>
			<path
				d="M2.5 5.5 7 9.5 12 2.5l5 7 4.5-4L20 14H4z"
				fill="url(#hexlop-crown)"
				stroke="#c9801a"
				strokeWidth="0.8"
				strokeLinejoin="round"
			/>
			<circle cx="2.5" cy="5" r="1.6" fill="#ffd75e" />
			<circle cx="12" cy="2" r="1.6" fill="#ffd75e" />
			<circle cx="21.5" cy="5" r="1.6" fill="#ffd75e" />
			<rect x="4" y="12.6" width="16" height="2.4" rx="1" fill="#e8951f" />
		</svg>
	);
}

// A group's face: up to three member faces side by side, each later one in front, like stacked coins.
// The outline is the background color (--stack-bg), so overlapping faces never blend into one shape.
export function GroupStack({
	members,
	size = 30,
}: {
	members: string[];
	size?: number;
}) {
	const shown = members.slice(0, 3);
	const w = size / 40; // thin: just enough to split overlapping faces
	const c = "var(--stack-bg, var(--sidebar))";
	return (
		<span
			className="hexlop-stack flex shrink-0 items-end"
			style={{ height: size + 4 }}
		>
			{shown.map((id, i) => (
				<span
					key={id}
					style={{
						marginLeft: i ? -size * 0.3 : 0,
						zIndex: i,
						filter: i
							? `drop-shadow(${w}px 0 0 ${c}) drop-shadow(-${w}px 0 0 ${c}) drop-shadow(0 ${w}px 0 ${c}) drop-shadow(0 -${w}px 0 ${c})`
							: undefined,
					}}
				>
					<Member id={id} size={size} />
				</span>
			))}
			{members.length > 3 && (
				<span className="ml-0.5 self-center text-[10px] font-medium text-muted-foreground">
					+{members.length - 3}
				</span>
			)}
		</span>
	);
}

"use client";

import { useAvatar, useChatAvatarRef } from "@/lib/avatar";
import { cn } from "@/lib/utils";

// Second line of a sidebar row: what the agent needs, else its last reply.
export function StatusLine({
	attention,
	status,
}: {
	attention?: number;
	status?: string | null;
}) {
	const text = attention
		? "Needs your approval"
		: status
				?.replace(/[*_`#>]+/g, "")
				.replace(/\s+/g, " ")
				.trim();
	if (!text) return null;
	return (
		<span
			className={cn(
				"truncate text-xs",
				attention ? "font-medium text-primary" : "text-muted-foreground",
			)}
		>
			{text}
		</span>
	);
}

// "3:10 AM" today, "Yesterday", a weekday this week, else a short date.
export function when(iso?: string) {
	if (!iso) return "";
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return "";
	const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
	if (d.toDateString() === new Date().toDateString())
		return d.toLocaleTimeString("en-US", {
			hour: "numeric",
			minute: "2-digit",
			hour12: true,
		});
	if (days < 2) return "Yesterday";
	if (days < 7) return d.toLocaleDateString([], { weekday: "long" });
	return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

// The open agent's row glows in that agent's own color: a soft wash from the face, a faint rim.
export function AgentTint({
	chatId,
	avatar,
}: {
	chatId: string;
	avatar?: string | null;
}) {
	const color = useAvatar(avatar, chatId)?.color;
	return color ? <Glow color={color} /> : null;
}

// A group glows in its first face's color (the Admin's, or the first member's).
export function GroupTint({ id }: { id: string }) {
	const color = useAvatar(useChatAvatarRef(id), id)?.color;
	return color ? <Glow color={color} /> : null;
}

function Glow({ color }: { color: string }) {
	// Last in its row, and kept when collapsed: the icon sidebar hides every child after the face.
	return (
		<i
			aria-hidden
			className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] opacity-0 group-data-[collapsible=icon]:block! transition-opacity duration-200 in-data-active:opacity-100"
			style={{
				background: `radial-gradient(120% 140% at 0% 50%, color-mix(in oklab, ${color} 26%, transparent), transparent 70%)`,
				boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${color} 22%, transparent)`,
			}}
		/>
	);
}

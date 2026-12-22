"use client";

export const SUGGESTIONS = [
	"Search the web for this week's top AI news.",
	"What can you do?",
	"Set up a routine that sends me a morning briefing.",
];

// The user's own clock (their time zone) picks the greeting.
export const greeting = () => {
	const h = new Date().getHours();
	return h < 5
		? "Good evening"
		: h < 12
			? "Good morning"
			: h < 17
				? "Good afternoon"
				: "Good evening";
};

export const MODES = ["ask", "plan", "full"];

// Loading a finished chat replays every helper's stream (hundreds of renders in a group):
// follow only helpers opened after load, unless a turn was still running.
// shortcut: an old helper continued later (same task) shows no live steps until its reply lands.
export function followNew(events?: unknown[]) {
	const list = (events ?? []) as {
		type: string;
		data?: { sessionId?: string };
	}[];
	const count = (t: string) => list.filter((e) => e.type === t).length;
	if (count("turn.started") > count("turn.settled")) return true;
	const old = new Set(
		list.flatMap((e) =>
			e.type === "child.opened" && e.data?.sessionId ? [e.data.sessionId] : [],
		),
	);
	return old.size
		? ({ sessionId }: { sessionId: string }) => !old.has(sessionId)
		: true;
}

// The text-only copy (metadata.imported) is hidden once earlier turns are drawn in full.
export function liveMessages<M extends { metadata?: unknown }>(
	messages: readonly M[],
	earlierShown: boolean,
) {
	return earlierShown
		? messages.filter((m) => !(m.metadata as { imported?: boolean })?.imported)
		: messages;
}

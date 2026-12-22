import type { EveMessage, useEveAgent } from "eve/react";
import { useEffect, useState } from "react";
import { liveMessages } from "@/components/chat/chat-view";
import { PAGE } from "@/components/chat/older-messages";
import { startOrder } from "@/components/chat/split-turn";
import type { AgentRun } from "@/features/routines/data";
import { useAgentRuns } from "@/features/routines/data";
import { notifyAttention } from "@/lib/api";

// The chat's rows: earlier sessions' messages (kept after a reseed) then this session's,
// paged from the end; and this agent's routine runs, whose approvals count in its badge.
export function useChatRows({
	agent,
	pastSessions,
	chatIdRef,
	embedded,
	open,
}: {
	agent: ReturnType<typeof useEveAgent>;
	pastSessions: readonly string[];
	chatIdRef: React.RefObject<string | undefined>;
	embedded?: boolean;
	open: number;
}) {
	const order = startOrder(agent.events);
	const [past, setPast] = useState<{
		messages: typeof agent.messages;
		order: typeof order;
	}>({ messages: [], order: new Map() });
	// A new session starts with a text-only copy of earlier turns: hide it where they're drawn in full.
	const live = liveMessages(
		agent.messages,
		past.messages.length + pastSessions.length > 0,
	);
	let empty =
		past.messages.length === 0 && live.length === 0 && !pastSessions.length;
	const [shown, setShown] = useState(PAGE);
	// Earlier sessions are over: their rows never stream.
	const rows = [
		...past.messages.map(
			(m, i) => [m, past.order, `p${i}:${m.id}`, true] as const,
		),
		...live.map((m) => [m, order, m.id, false] as const),
	];
	const hidden = Math.max(0, rows.length - shown);
	// This agent's routine runs: shown in its chat, and their approvals in its badge.
	const runs = useAgentRuns(embedded ? undefined : chatIdRef.current).data
		?.runs;
	const runNeeds = runs?.reduce((n, r) => n + r.needs, 0) ?? 0;
	if (runs?.length) empty = false;
	// biome-ignore lint/correctness/useExhaustiveDependencies: embedded never changes
	useEffect(() => {
		if (chatIdRef.current && !embedded)
			notifyAttention(chatIdRef.current, open + runNeeds);
	}, [open, runNeeds]);
	return { order, past, setPast, live, empty, rows, hidden, setShown, runs };
}

// Each run sits before the first shown row that came after it: runs by row index.
export function placeRuns(
	shownRows: readonly (readonly [EveMessage, ...unknown[]])[],
	runs: AgentRun[] | undefined,
	events: ReturnType<typeof useEveAgent>["events"],
) {
	// Turn times from the events.
	const turnAt = new Map<string, number>();
	for (const e of events) {
		const t = (e.data as { turnId?: unknown } | undefined)?.turnId;
		if (typeof t === "string" && !turnAt.has(t))
			turnAt.set(t, Date.parse(e.meta.at));
	}
	// A message without a turn time (user messages, earlier sessions) takes the one before it.
	let last = Number.NEGATIVE_INFINITY;
	const rowAt = shownRows.map(([m]) => {
		const t = m.metadata?.turnId ? turnAt.get(m.metadata.turnId) : undefined;
		if (t !== undefined) last = t;
		return last;
	});
	const runsBefore = new Map<number, AgentRun[]>();
	for (const run of [...(runs ?? [])].reverse()) {
		const at = Date.parse(run.startedAt);
		let i = rowAt.findIndex((t) => t > at);
		if (i < 0) i = rowAt.length;
		runsBefore.set(i, [...(runsBefore.get(i) ?? []), run]);
	}
	return runsBefore;
}

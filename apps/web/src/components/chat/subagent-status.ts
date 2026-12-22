"use client";

import { agentCallActivity } from "eve/client";
import type { EveMessage, EveToolPart, UseEveAgentReturn } from "eve/react";

type Status = "working" | "done" | "failed" | "waiting" | "cancelled";

export const STATUS: Record<
	Status,
	{ label: string; variant: "secondary" | "outline" | "destructive" }
> = {
	working: { label: "Working", variant: "secondary" },
	waiting: { label: "Needs you", variant: "outline" },
	done: { label: "Done", variant: "outline" },
	failed: { label: "Failed", variant: "destructive" },
	cancelled: { label: "Cancelled", variant: "outline" },
};

export function statusOf(part: EveToolPart, running: boolean): Status {
	if (part.state === "failed" || part.state === "rejected") return "failed";
	if (part.state === "cancelled") return "cancelled";
	if (part.interaction?.status === "open") return "waiting";
	return running ? "working" : "done";
}

export function childMessages(
	agent: UseEveAgentReturn | undefined,
	callId: string,
): EveMessage[] {
	if (!agent) return [];
	const activity = agentCallActivity(agent, callId);
	if (activity.status !== "linked") return [];
	return activity.sessions.flatMap(({ sessionId, turns }) => {
		const observed = agent.agents[sessionId]?.observation;
		if (!observed || observed.status === "not-followed") return [];
		const turnIds = new Set(turns.map((t) => t.turnId));
		return observed.conversation.messages.filter(
			(m) =>
				m.role === "assistant" &&
				(turnIds.size === 0 || turnIds.has(String(m.metadata?.turnId))),
		);
	});
}

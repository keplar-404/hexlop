"use client";

import { AS_MEMBER } from "@repo/shared/groups-input";
import { agentCallActivity } from "eve/client";
import type { UseEveAgentReturn } from "eve/react";
import { useEffect, useSyncExternalStore } from "react";

let source: UseEveAgentReturn | undefined;

const listeners = new Set<() => void>();

const subscribe = (fn: () => void) => {
	listeners.add(fn);
	return () => listeners.delete(fn);
};

export function useSubagents(agent: UseEveAgentReturn) {
	useEffect(() => {
		source = agent;
		for (const fn of listeners) fn();
	});
}

export const useSource = () =>
	useSyncExternalStore(
		subscribe,
		() => source,
		() => undefined,
	);

// Group members' helper sessions (name -> session), for the computer panel's screen picker.
export function useMemberScreens() {
	const agent = useSource();
	const screens = new Map<string, string>();
	for (const m of agent?.messages ?? [])
		for (const p of m.parts) {
			if (p.type !== "tool" || p.name !== "agent") continue;
			const name = AS_MEMBER.exec(
				String((p.input as { message?: unknown })?.message ?? ""),
			)?.[1];
			const act = agentCallActivity(agent as UseEveAgentReturn, p.callId);
			if (name && act.status === "linked")
				for (const s of act.sessions) screens.set(name, s.sessionId);
		}
	return screens;
}

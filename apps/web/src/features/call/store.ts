import { create } from "zustand";
import type { CallSound } from "./sound";

export type CallLine = { at: number; who: "them" | "you"; text: string };
export type Call = {
	chatId: string;
	state: "connecting" | "listening" | "thinking" | "speaking" | "ended";
	// The agent's name, known once it picks up.
	name?: string;
	startedAt?: number;
	// Seconds it lasted, once over.
	lasted?: number;
	why?: string;
	muted: boolean;
	// A small bar in the corner, so the chat behind it can be used.
	small: boolean;
	lines: CallLine[];
	sound?: CallSound;
};

// One call at a time, kept outside the page parts: opening another chat doesn't end it.
const useStore = create<{ call?: Call }>(() => ({}));
export const useCall = () => useStore((s) => s.call);
export const currentCall = () => useStore.getState().call;
export const setCall = (call: Call | undefined) => useStore.setState({ call });
export const changeCall = (change: Partial<Call>) =>
	useStore.setState((s) => (s.call ? { call: { ...s.call, ...change } } : s));
export const addLine = (line: CallLine) =>
	useStore.setState((s) =>
		s.call
			? {
					call: {
						...s.call,
						// Words are written down a moment after they were said.
						lines: [...s.call.lines, line].sort((a, b) => a.at - b.at),
					},
				}
			: s,
	);

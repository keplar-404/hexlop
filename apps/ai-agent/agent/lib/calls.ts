import { defineState } from "eve/context";
import { takeSlot } from "./helpers";

// Tool calls one chat runs at once (the model can ask for many in one step).
export const MAX_CALLS = 15;

// Kept in state: the approval policy has no session view. hooks/helpers.ts frees slots.
const working = defineState<string[]>("hexlop.calls.working", () => []);

export function callSlot(callId: string): string | undefined {
	const r = takeSlot(working.get(), callId, MAX_CALLS);
	if ("denied" in r)
		return `${MAX_CALLS} tool calls are already running, the most at once. Wait for some to finish, then make this one.`;
	working.update(() => r.working);
	return undefined;
}

export function callDone(callId: string) {
	working.update((ids) => ids.filter((id) => id !== callId));
}

// A slot a denied or interrupted call never gave back can't outlive its turn.
export const callsReset = () => working.update(() => []);

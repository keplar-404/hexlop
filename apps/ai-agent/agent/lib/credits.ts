// Credits module: a turn reserves credits in chunks before it spends them (see hooks/credits.ts).

import { slugsIn } from "@repo/shared/routines";
import { defineState } from "eve/context";
import { appUserId } from "./db";

// Small enough that parallel turns can't lock up much of a balance, big enough that most turns reserve once.
export const CHUNK = 50;

// This session's current turn: who pays, what it reserved and what it spent so far.
// Durable (eve state), so it survives a crash or a step that resumes in another process.
export const turnCredits = defineState("k4.turn-credits", () => ({
	turn: "",
	payer: null as string | null,
	held: 0,
	chunks: 0,
	spent: 0,
	out: false,
	// A charge whose settle failed; the next turn retries it (same ledger key, so it pays once).
	due: null as { payer: string; owner: string; spent: number } | null,
}));

export const holdOwner = (sessionId: string, turnId: string) =>
	`chat:${sessionId}:${turnId}`;

type Auth = Parameters<typeof appUserId>[0];
// The active caller pays; a helper's or routine's session falls back to who started it.
export const payerOf = (auth: { current: Auth; initiator: Auth }) =>
	appUserId(auth.current) ?? appUserId(auth.initiator);

// Tools we pay for per call, in credits at about 2x cost; added to the turn's bill (hooks/credits.ts).
// Firecrawl search ≈ $0.002-0.005 (more with page content); a Composio action ≈ $0.00015, one
// credit per action in a batch. Approved routine actions pay in the backend (routine-approvals.ts).
export function toolCredits(name: string, input: unknown) {
	if (name === "web_search")
		return (input as { scrape?: boolean } | null)?.scrape ? 30 : 10;
	if (name.endsWith("COMPOSIO_MULTI_EXECUTE_TOOL"))
		return Math.max(1, slugsIn(input).length);
	if (name === "use_connector") return 1;
	return 0;
}

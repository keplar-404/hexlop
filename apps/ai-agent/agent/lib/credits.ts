// Credits module: a turn reserves credits in chunks before it spends them (see hooks/credits.ts).

import { slugsIn } from "@repo/shared/routines";
import { defineState } from "eve/context";
import { appUserId } from "./db";

// Small enough that parallel turns can't lock up much of a balance, big enough that most turns reserve once.
export const CHUNK = 50;

// This session's current turn: who pays, what it reserved and what it spent so far.
// Durable (eve state), so it survives a crash or a step that resumes in another process.
export const turnCredits = defineState("hexlop.turn-credits", () => ({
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

type Turn = { payer: string | null; out: boolean };
// Must the next model call stop? Only our models need credits: the user pays for their own key themselves,
// so it always runs, with no plan and no credits.
export const modelStops = (t: Turn, ownKey: boolean) =>
	!ownKey && !!t.payer && t.out;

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

// Must this tool call stop? An own-key chat runs on at 0 credits, but what we pay for does not. Media, calls,
// meetings and the computer reserve their own credits; searching files costs none, but runs on our GPU.
export const toolStops = (t: Turn, name: string, input: unknown) =>
	!!t.payer &&
	t.out &&
	(name === "search_files" || toolCredits(name, input) > 0);

// Credits module: a turn reserves credits in chunks before it spends them (see hooks/credits.ts).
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

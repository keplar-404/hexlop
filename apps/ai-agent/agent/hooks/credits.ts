// Credits module: reserve, track, settle. Delete to stop charging.
// Reserve-then-settle (as LibreChat and LiteLLM do): a turn holds CHUNK credits before its first model
// call, and what it overspent plus another chunk when it has spent them; at the end it pays the real cost and frees the rest.
// A paused turn (approval, sign-in) keeps its hold and resumes with the same turn id, so it settles
// once, at the end; a hold that outlives its TTL is freed and the spend still settles from state.
// About 2 database writes per turn. Holds are atomic, so parallel turns can't overspend one balance.

import { reserve, settle } from "@repo/shared/credit-holds";
import { tokenCredits } from "@repo/shared/credit-prices";
import { call } from "eve/events";
import { defineHook } from "eve/hooks";
import {
	CHUNK,
	holdOwner,
	payerOf,
	toolCredits,
	turnCredits,
} from "../lib/credits";
import { db } from "../lib/db";
import { persistently } from "../lib/persistently";

type Recorded = {
	kind?: string;
	usage?: {
		inputTokens?: number;
		outputTokens?: number;
		cacheReadTokens?: number;
		costUsd?: number;
	};
};

type Ctx = {
	session: { id: string };
	turn: { id: string } | null;
};

// Holds what the turn has spent past its hold, plus the next chunk: one call can cost far more than a chunk.
// `out` stops the turn's next model call (agent.ts) when the balance can't cover that.
async function holdMore(ctx: Ctx) {
	const t = turnCredits.get();
	if (!t.payer || !ctx.turn) return;
	const owner = holdOwner(ctx.session.id, ctx.turn.id);
	const got = await reserve(
		db(),
		t.payer,
		owner,
		`${owner}:${t.chunks}`,
		Math.ceil(Math.max(0, t.spent - t.held)) + CHUNK,
	);
	turnCredits.update((s) => ({
		...s,
		held: s.held + got,
		chunks: s.chunks + 1,
		out: s.held + got <= s.spent,
	}));
}

// True = paid.
const pay = (d: { payer: string; owner: string; spent: number }) =>
	persistently(`credits settle failed ${d.owner}`, () =>
		settle(db(), d.payer, d.owner, d.owner, d.spent, "chat"),
	);

async function finish(ctx: Ctx) {
	const t = turnCredits.get();
	if (!t.payer || !ctx.turn || t.turn !== ctx.turn.id) return;
	const d = {
		payer: t.payer,
		owner: holdOwner(ctx.session.id, ctx.turn.id),
		spent: t.spent,
	};
	const paid = await pay(d);
	// Unpaid: kept for the next turn, which pays it before reserving anything.
	turnCredits.update((s) => ({
		...s,
		payer: null,
		held: 0,
		spent: 0,
		due: paid ? null : d,
	}));
}

export default defineHook({
	events: {
		async "turn.started"(_e, ctx) {
			const due = turnCredits.get().due;
			// Still failing: throwing fails this turn before its first model call, so nothing runs unpaid.
			if (due && !(await pay(due)))
				throw new Error("Billing is unavailable. Try again shortly.");
			turnCredits.update(() => ({
				due: null,
				turn: ctx.turn?.id ?? "",
				payer: payerOf(ctx.session.auth),
				held: 0,
				chunks: 0,
				spent: 0,
				out: false,
			}));
			await holdMore(ctx);
		},
		async "usage.recorded"(event, ctx) {
			const data = event.data as Recorded;
			// "model" only: delegated records repeat a helper's own model answers.
			if (data.kind !== "model" || !data.usage) return;
			const cost = tokenCredits(
				ctx.session.auth.current?.attributes.model,
				data.usage,
			);
			turnCredits.update((s) => ({ ...s, spent: s.spent + cost }));
			const t = turnCredits.get();
			if (t.payer && !t.out && t.spent >= t.held) await holdMore(ctx);
		},
		// Paid tools (web search, app actions) join the turn's bill when they start running.
		async "call.started"(event, ctx) {
			const c = call(ctx.view, event.data.callId);
			const cost = c ? toolCredits(c.name, c.input) : 0;
			if (!cost) return;
			turnCredits.update((s) => ({ ...s, spent: s.spent + cost }));
			const t = turnCredits.get();
			if (t.payer && !t.out && t.spent >= t.held) await holdMore(ctx);
		},
		"turn.settled"(_e, ctx) {
			return finish(ctx);
		},
		"session.ended"(_e, ctx) {
			return finish(ctx);
		},
	},
});

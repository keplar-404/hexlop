import { findModel } from "./models";
import { parseRef } from "./provider-refs";

export const MARKUP = 1.25;

// Media costs more per call than chat; voice typing in the prompt bar costs less.
export const MEDIA_MARKUP = 1.5;

// Reserves up to `want` credits in one statement and returns how many it got (0 = out of credits).
// Atomic: the update locks the user's row, so parallel work can't reserve the same credits.
// Idempotent on `id`: a retried call returns the first result. Frees expired holds on the way.
// Uses PostgreSQL 18's RETURNING old/new.
// Ends `owner`'s holds and charges the real cost, in one statement. A repeated key changes nothing.
// cost 0 only frees the holds. Plan credits go first; bought ones may dip below 0 by the overshoot.
export type Usage = {
	inputTokens?: number;
	outputTokens?: number;
	cacheReadTokens?: number;
};

// Fractional credits for one model answer. The user's own keys and free models cost 0.
export function tokenCredits(modelRef: unknown, u: Usage) {
	if (parseRef(modelRef)) return 0;
	const p = findModel(modelRef).price;
	const cached = u.cacheReadTokens ?? 0;
	const fresh = Math.max(0, (u.inputTokens ?? 0) - cached);
	const usd =
		(fresh * p[0] + (u.outputTokens ?? 0) * p[1] + cached * p[2]) / 1e6;
	return usd * 1000 * MARKUP;
}

// Whole credits for a media call that cost `usd` (from mediaModels or OpenRouter's usage.cost).
export const mediaCredits = (usd: number, markup = MEDIA_MARKUP) =>
	usd > 0 ? Math.ceil(usd * 1000 * markup) : 0;

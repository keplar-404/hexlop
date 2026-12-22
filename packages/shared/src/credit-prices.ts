import { MARKUP } from "./credit-rates";
import { findModel } from "./models";
import { parseRef } from "./provider-refs";

export * from "./credit-rates";

export type Usage = {
	inputTokens?: number;
	outputTokens?: number;
	cacheReadTokens?: number;
	// What the provider says the call cost (OpenRouter reports it): exact even when it
	// routed to another host ("Run on another provider"), so it wins over the price list.
	costUsd?: number;
};

// Fractional credits for one model answer. The user's own keys and free models cost 0.
export function tokenCredits(modelRef: unknown, u: Usage) {
	if (parseRef(modelRef)) return 0;
	if (u.costUsd !== undefined) return u.costUsd * 1000 * MARKUP;
	const p = findModel(modelRef).price;
	const cached = u.cacheReadTokens ?? 0;
	const fresh = Math.max(0, (u.inputTokens ?? 0) - cached);
	const usd =
		(fresh * p[0] + (u.outputTokens ?? 0) * p[1] + cached * p[2]) / 1e6;
	return usd * 1000 * MARKUP;
}

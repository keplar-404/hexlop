// Credits module: one charge per turn for its model answers. Delete to stop charging.
import { charge, tokenCredits } from "@repo/shared/credits";
import { defineHook } from "eve/hooks";
import { appUserId, db } from "../lib/db";

// Per session: the turn's spend so far. The key (first usage line) makes the charge idempotent.
// ponytail: in memory; a process crash mid-turn drops that turn's charge.
const open = new Map<
	string,
	{ userId: string; key: string; credits: number }
>();

async function settle(sessionId: string) {
	const t = open.get(sessionId);
	open.delete(sessionId);
	if (!t || t.credits <= 0) return;
	await charge(db(), t.userId, t.key, Math.ceil(t.credits), "chat").catch((e) =>
		console.error("credits charge failed", t.key, e),
	);
}

type Recorded = {
	kind?: string;
	usage?: {
		inputTokens?: number;
		outputTokens?: number;
		cacheReadTokens?: number;
	};
};

export default defineHook({
	events: {
		"usage.recorded"(event, ctx) {
			const data = event.data as Recorded;
			// "model" only: delegated records repeat a helper's own model answers.
			if (data.kind !== "model" || !data.usage) return;
			const userId = appUserId(ctx.session.auth.initiator);
			if (!userId) return;
			const cost = tokenCredits(
				ctx.session.auth.current?.attributes.model,
				data.usage,
			);
			const t = open.get(ctx.session.id) ?? {
				userId,
				key: `chat:${ctx.session.id}:${ctx.position.line}:${ctx.position.index}`,
				credits: 0,
			};
			t.credits += cost;
			open.set(ctx.session.id, t);
		},
		"turn.settled"(_e, ctx) {
			return settle(ctx.session.id);
		},
		"turn.paused"(_e, ctx) {
			return settle(ctx.session.id);
		},
		"session.ended"(_e, ctx) {
			return settle(ctx.session.id);
		},
	},
});

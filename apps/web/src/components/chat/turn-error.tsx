"use client";

import { findModel } from "@repo/shared/models";
import type { EveMessage } from "eve/react";
import { Button } from "@/components/ui/button";
import type { useChatAgent } from "./chat-agent";
import type { useChatModels } from "./chat-models";
import type { useChatSend } from "./use-chat-send";

// OpenRouter's words when the pinned provider can't take the call (down, full, filtered out).
const DOWN =
	/no endpoints found|provider returned error|overloaded|unavailable|rate.?limit|timed? ?out|\b(429|502|503|504)\b/i;

const lastAsk = (messages: readonly EveMessage[]) => {
	const m = messages.findLast((x) => x.role === "user");
	return m?.parts
		.flatMap((p) => (p.type === "text" ? [p.text] : []))
		.join("\n");
};

// The last turn's error. A model that's down offers: the same model on any provider, or another model.
export function TurnError({
	agent,
	picks,
	sent,
}: {
	agent: ReturnType<typeof useChatAgent>["agent"];
	picks: ReturnType<typeof useChatModels>;
	sent: ReturnType<typeof useChatSend>;
}) {
	const error = agent.error;
	if (!error) return null;
	const ask = lastAsk(agent.messages);
	// After a reload only the error is left: the model in the prompt bar then.
	const sentWith = sent.sentWith ?? picks.model;
	const failed = findModel(sentWith);
	if (!DOWN.test(error.message) || !ask || failed.id !== sentWith)
		return (
			<p role="alert" className="text-sm text-destructive">
				{error.message}
			</p>
		);
	const changed = picks.model !== failed.id;
	return (
		<div
			role="alert"
			className="flex flex-wrap items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm"
		>
			<p className="min-w-0 flex-1" title={error.message}>
				<b>{failed.name}</b>
				{failed.host ? ` on ${failed.host}` : ""} isn't answering right now. Run
				it on another provider, or pick another model.
			</p>
			{failed.endpoint && (
				<Button
					size="sm"
					variant="outline"
					onClick={() => void sent.send(ask, { route: "any" })}
				>
					Run on another provider
				</Button>
			)}
			{changed ? (
				<Button size="sm" onClick={() => void sent.send(ask)}>
					Retry with {picks.current.name}
				</Button>
			) : (
				<Button
					size="sm"
					onClick={() =>
						// The prompt bar's model picker (model-studio.tsx), opened from here.
						document
							.querySelector<HTMLElement>('form [aria-label^="Model: "]')
							?.click()
					}
				>
					Pick another model
				</Button>
			)}
		</div>
	);
}

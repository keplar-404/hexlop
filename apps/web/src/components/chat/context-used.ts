import type { runs } from "eve/events";

type Run = Pick<ReturnType<typeof runs>[number], "turnId" | "usage">;

// How many tokens the next message starts from: the last prompt plus the reply that joined it.
// Input tokens already include the ones read from the cache.
export function contextUsed(all: readonly Run[]) {
	const last = all.findLast((r) => r.usage);
	if (!last?.usage) return 0;
	if (last.turnId) return last.usage.inputTokens + last.usage.outputTokens;
	// Just compacted (a run outside any turn): it read the old chat to write a summary. What is left is the summary on
	// top of the instructions and tools, about the chat's smallest prompt, until the next reply tells.
	const prompts = all.flatMap((r) =>
		r.usage && r.turnId ? [r.usage.inputTokens] : [],
	);
	return (prompts.length ? Math.min(...prompts) : 0) + last.usage.outputTokens;
}

import { defineAgent } from "eve";
import { approval } from "./lib/approval";
import { agentModel } from "./lib/model";

export default defineAgent({
	model: agentModel,
	approval,
	experimental: { workflow: { retention: 0 } },
	limits: {
		sessionTimeoutMs: 2 * 24 * 60 * 60_000,
		// Asks the user to approve more tokens mid-chat; spending itself is capped per user by credit holds.
		sessionUsage: ({ total, window }) => {
			const used = total.inputTokens - total.cacheReadTokens;
			const approvedAt = used - (window.inputTokens - window.cacheReadTokens);
			let next = 200_000;
			while (next <= approvedAt) next *= 2;
			return used >= next;
		},
	},
});

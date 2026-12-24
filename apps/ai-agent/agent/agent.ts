import { defineAgent } from "eve";
import { approval } from "./lib/approval";
import { agentModel } from "./lib/model";

export default defineAgent({
	model: agentModel,
	approval,
	experimental: { workflow: { retention: 0 } },
	limits: {
		sessionTimeoutMs: 2 * 24 * 60 * 60_000,
		// No token prompt: credits stop a chat (lib/model.ts). Left out, eve would ask at 40M tokens.
		sessionUsage: false,
	},
});

import { addThreadSession } from "@repo/shared/slack";
import { defineHook } from "eve/hooks";
import { db } from "../lib/db";
import { persistently } from "../lib/persistently";

// Notes each Slack thread's session on the thread: the agent's own chat doesn't know it, and deleting or
// clearing the agent has to delete what was said there (packages/shared/src/chat-wipe.ts).
export default defineHook({
	events: {
		async "turn.started"(_event, ctx) {
			const thread = ctx.session.auth.current?.attributes.slackThread;
			if (ctx.session.parent || typeof thread !== "string") return;
			await persistently("slack session not noted", () =>
				addThreadSession(db(), thread, ctx.session.id),
			);
		},
	},
});

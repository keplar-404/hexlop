import * as Sentry from "@sentry/node";
import { defineInstrumentation } from "eve/instrumentation";

// Failed turns, model runs and tool calls go to Sentry. No SENTRY_AGENT_DSN (local dev) = no-op.
// Errors only, no prompts or replies: chats are private.
const report = (what: string) => (event: { outcome: string }) => {
	if (event.outcome === "failed")
		Sentry.captureMessage(`${what} failed`, {
			level: "error",
			extra: { event },
		});
};

export default defineInstrumentation({
	tracePolicy: () => ({
		emit: true,
		recordInputs: false,
		recordOutputs: false,
	}),
	setup: async () => {
		Sentry.init({
			dsn: process.env.SENTRY_AGENT_DSN,
			// Telegram's addresses carry the bot's token, and error reports list recent requests.
			beforeBreadcrumb: (crumb) => {
				if (typeof crumb.data?.url === "string")
					crumb.data.url = crumb.data.url.replace(/\/bot[^/]+/, "/bot<token>");
				return crumb;
			},
		});
	},
	events: {
		"turn.settled": report("turn"),
		"model.settled": report("model run"),
		"call.settled": report("tool call"),
	},
	flush: async () => {
		await Sentry.flush(2000);
	},
});

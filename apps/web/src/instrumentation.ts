import * as Sentry from "@sentry/nextjs";

// Server and edge errors, plus warn/error logs. No SENTRY_DSN (local dev) = no-op.
// No prompts or replies: chats are private.
export function register() {
	Sentry.init({
		dsn: process.env.SENTRY_DSN,
		tracesSampleRate: 0.1,
		integrations: [
			Sentry.serveTunnelIntegration(),
			Sentry.consoleLoggingIntegration({ levels: ["warn", "error"] }),
		],
		dataCollection: { genAI: { inputs: false, outputs: false } },
		_experiments: { agentSetupComplete: true },
	});
}

export const onRequestError = Sentry.captureRequestError;

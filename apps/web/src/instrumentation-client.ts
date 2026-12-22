import * as Sentry from "@sentry/nextjs";
// Dev-only demo data (src/demo). Delete this import together with the src/demo folder to remove it.
import "./demo";

// Browser errors. No NEXT_PUBLIC_SENTRY_DSN (local dev) = no-op.
// Replay: only sessions that hit an error (cheap on quota); all text and media hidden (private chats).
Sentry.init({
	dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
	// Through our own server (serveTunnelIntegration): ad blockers block sentry.io.
	tunnel: true,
	tracesSampleRate: 0.1,
	replaysSessionSampleRate: 0,
	replaysOnErrorSampleRate: 1,
	integrations: [
		Sentry.replayIntegration({ maskAllText: true, blockAllMedia: true }),
	],
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;

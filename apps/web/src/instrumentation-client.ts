import * as Sentry from "@sentry/nextjs";
// Demo data (src/demo), switched on in Settings by its owner. Delete this import, the folder and its
// switch in components/settings/account.tsx to remove it.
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

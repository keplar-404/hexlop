import path from "node:path";
import { withSentryConfig } from "@sentry/nextjs/config";
import { withEve } from "eve/next";
import type { NextConfig } from "next";

// Every response, static files included. The page's script policy (a nonce per request) is set
// in src/proxy.ts; both headers apply, so this one adds no script rule.
const CSP = [
	"frame-ancestors 'none'",
	"object-src 'none'",
	"base-uri 'self'",
].join("; ");

const nextConfig: NextConfig = {
	// No cacheComponents: Next.js #94750 breaks hydration on some chat loads.
	reactCompiler: true,
	poweredByHeader: false,
	// No Next.js button on the page in dev; errors still show.
	devIndicators: false,
	// Dev only: open `next dev` through a tunnel (checkout redirects, webhooks).
	allowedDevOrigins: ["*.trycloudflare.com", "*.ngrok-free.dev"],
	// Config redirect: redirect() in a page throws during the prerender check.
	async redirects() {
		return [
			// The addresses used until 2026-12-23: old chats and bookmarks still link to them.
			{
				source: "/dashboard/chat/:id",
				destination: "/dh/c/:id",
				permanent: false,
			},
			{ source: "/dashboard/chat", destination: "/dh", permanent: false },
			{
				source: "/dashboard/:path*",
				destination: "/dh/:path*",
				permanent: false,
			},
		];
	},
	// Stops other sites from framing the app (clickjacking the approve buttons).
	async headers() {
		return [
			{
				source: "/:path*",
				headers: [
					{ key: "Content-Security-Policy", value: CSP },
					{ key: "X-Content-Type-Options", value: "nosniff" },
					// Browsers use https only, for a year (ignored on http://localhost).
					{ key: "Strict-Transport-Security", value: "max-age=31536000" },
					{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
				],
			},
		];
	},
	turbopack: {
		root: path.join(__dirname, "../.."),
		rules: {
			"*.css": {
				loaders: ["@tailwindcss/turbopack"],
				as: "*.css",
			},
		},
	},
};

// withEve forwards only /eve/v1/* to the agent; its workflow callbacks and custom routes
// (Composio's webhook, agent/channels/routine-events.ts) get the same agent address here.
const eve = withEve(nextConfig, { eveRoot: "../ai-agent" });
const withAgent: typeof eve = async (...args) => {
	const config = await eve(...args);
	const rewrites = config.rewrites;
	config.rewrites = async () => {
		const r = (await rewrites?.()) as {
			beforeFiles: { source: string; destination: string }[];
		};
		const agent = new URL(r.beforeFiles[0].destination).origin;
		// On Railway the agent is its own service (EVE_NEXT_PRODUCTION_ORIGIN). eve expects a proxy there
		// that strips this prefix; the agent is reached directly, so it is dropped here.
		const eveRoutes = r.beforeFiles.map((x) => ({
			...x,
			destination: x.destination.replace("/_eve_internal/eve/", "/"),
		}));
		// Workflow step callbacks (WORKFLOW_LOCAL_BASE_URL is this site), Composio's, Telegram's and Slack's webhooks.
		const own = [
			"/.well-known/workflow/:path*",
			"/routines/events",
			"/telegram/webhook",
			"/slack/webhook",
		].map((p) => ({ source: p, destination: agent + p }));
		// Fonts for old PowerPoint files (file-convert.ts). Font files only: nothing else from that site.
		const fonts = {
			source: "/fonts/office/:family([a-z0-9-]+)/:file([A-Za-z0-9_-]+\\.ttf)",
			destination:
				"https://cdn.jsdelivr.net/npm/@expo-google-fonts/:family/:file",
		};
		return { ...r, beforeFiles: [...eveRoutes, ...own, fonts] };
	};
	return config;
};

// Uploads browser source maps (readable stack traces) when SENTRY_AUTH_TOKEN is set, i.e. on Railway.
export default withSentryConfig(withAgent, {
	org: "shehub",
	project: "hexlop-web",
	authToken: process.env.SENTRY_AUTH_TOKEN,
	silent: !process.env.CI,
	sourcemaps: { delete: true },
});

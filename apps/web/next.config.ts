import path from "node:path";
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
	// Config redirect: redirect() in a page throws during the prerender check.
	async redirects() {
		return [
			{
				source: "/dashboard",
				destination: "/dashboard/chat",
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

export default withEve(nextConfig, { eveRoot: "../ai-agent" });

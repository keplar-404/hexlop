import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";

// /eve is excluded: the agent checks its own bearer token. /routines/events is Composio's webhook
// and /telegram/webhook and /slack/webhook are those apps' (forwarded to the agent in next.config.ts; the agent checks each). /.well-known/workflow
// is the agent's step callbacks (eve checks them).
const authed = auth.middleware({
	loginUrl: "/login",
	// The login page's picture is shown before sign-in.
	publicRoutes: [
		"/",
		"/login",
		"/eve",
		"/routines/events",
		"/telegram/webhook",
		"/slack/webhook",
		"/.well-known/workflow",
		"/login-bots.webp",
		"/privacy",
		"/terms",
		"/acceptable-use",
		"/cookies",
		"/skill-credits",
	],
});

// Full script protection: a fresh nonce per request; only scripts carrying it, or files from this site,
// run. No 'strict-dynamic' (it would trust scripts that running code creates). No 'unsafe-inline', so injected markup can't run a script. Next.js reads the
// nonce from this request header and stamps its own scripts (pages render per request: app/layout.tsx).
// 'wasm-unsafe-eval' lets the Office file viewer start its WebAssembly reader; it doesn't allow eval() of text.
// Dev adds 'unsafe-eval' for React's dev tools.
function policy(nonce: string) {
	return [
		`script-src 'self' 'nonce-${nonce}' 'wasm-unsafe-eval'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
		// blob: the HEIC converter starts its worker from one. It keeps this policy, so it can't load other code.
		"worker-src 'self' blob:",
		"object-src 'none'",
		"base-uri 'self'",
		"frame-ancestors 'none'",
	].join("; ");
}

export default async function proxy(request: NextRequest) {
	const nonce = btoa(crypto.randomUUID());
	const csp = policy(nonce);
	const headers = new Headers(request.headers);
	headers.set("x-nonce", nonce);
	headers.set("content-security-policy", csp);
	// The auth middleware forwards these request headers on every allowed request.
	const response =
		(await authed(new NextRequest(request, { headers }))) ??
		NextResponse.next();
	response.headers.set("content-security-policy", csp);
	return response;
}

export const config = {
	// landing/: the home page's screenshots, shown before sign-in.
	matcher: [
		"/((?!_next/static|_next/image|icon.png|apple-icon.png|landing/|logos/).*)",
	],
};

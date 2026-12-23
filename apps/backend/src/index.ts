import { ComputerMoving } from "@repo/shared/computer-boot";
import { OutOfCredits } from "@repo/shared/credits";
import * as Sentry from "@sentry/bun";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { websocket } from "hono/bun";
import { compress } from "hono/compress";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { logger } from "hono/logger";
import { requestId } from "hono/request-id";
import { secureHeaders } from "hono/secure-headers";
import { allowedOrigin } from "./auth";
import { avatars } from "./avatars";
import { billing, billingWebhook } from "./billing/routes"; // billing module
import { chats } from "./chats";
import { myComputer } from "./computer";
import { computerSize } from "./computer-size";
import { computerWebhook } from "./computer-webhook"; // credits module
import { usage } from "./credits"; // credits module
import { files } from "./files";
import { groups } from "./groups";
import { mcp } from "./mcp";
import { me } from "./me";
import { payments } from "./payments"; // test payments module
import { providers } from "./providers";
import { routineTriggers } from "./routine-triggers"; // trigger module
import { routines } from "./routines";
import { skills } from "./skills";
import { terminal } from "./terminal";
import { transcribe } from "./transcribe";

// A real NUL character in any string of a JSON body (not the text "\\u0000" someone typed).
const hasNul = (text: string) => {
	let found = false;
	try {
		JSON.parse(text, (_k, v) => {
			if (typeof v === "string" && v.includes("\0")) found = true;
			return v;
		});
	} catch {} // malformed JSON: the route's validator answers 400
	return found;
};

const small = bodyLimit({ maxSize: 64 * 1024 });
const webhookBody = bodyLimit({ maxSize: 1024 * 1024 });
// A skill upload: 10 MB of files (skills.ts checks the real limits) plus form overhead.
const skillUpload = bodyLimit({ maxSize: 11 * 1024 * 1024 });

// Chained so the RPC client gets one inferred AppType (hono.dev/docs/guides/rpc).
// Order follows the hono-middleware skill: id, log, security headers, CORS, routes.
const app = new Hono()
	.use(requestId())
	.use(logger())
	.use(secureHeaders())
	.use(compress())
	// Hide zod's full error (regexes, limits); report only bad fields.
	.use(async (c, next) => {
		await next();
		if (c.res.status !== 400) return;
		const body = await c.res
			.clone()
			.json()
			.catch(() => null);
		if (body?.success !== false || body.error?.name !== "ZodError") return;
		// zod 4 serializes its issues as a JSON string in `message`.
		let issues: { path?: unknown[] }[] = [];
		try {
			issues = JSON.parse(body.error.message);
		} catch {}
		const fields = [
			...new Set(issues.map((i) => (i.path ?? []).join(".")).filter(Boolean)),
		];
		c.res = c.json({ error: "Invalid request.", fields }, 400);
	})
	// Largest real body is an 8,000-char memory note.
	.use((c, next) =>
		c.req.path === "/api/transcribe"
			? next()
			: // A provider's event can outgrow 64 KB (line items, risk data); a 413 would be retried forever.
				c.req.path === "/api/billing/webhook"
				? webhookBody(c, next)
				: c.req.path === "/api/me/skills" && c.req.method === "POST"
					? skillUpload(c, next)
					: small(c, next),
	)
	// Postgres text can't hold NUL: refuse it up front (400) instead of a database error (500).
	// Hono caches the body, so routes still read it.
	.use(async (c, next) => {
		if (
			c.req.method !== "GET" &&
			c.req.header("content-type")?.includes("application/json") &&
			hasNul(await c.req.text())
		)
			return c.json({ error: "Invalid request." }, 400);
		await next();
	})
	.use(
		"*",
		cors({
			origin: (o) => (allowedOrigin(o) ? o : null),
			// The browser reuses one preflight for 2h (Chrome's cap) instead of one per call.
			maxAge: 7200,
		}),
	)
	.route("/api/chats", chats)
	.route("/api/me/computer", myComputer)
	.route("/api/me/computer", computerSize)
	.route("/api/files", files)
	.route("/api/me/skills", skills)
	.route("/api/me/mcp", mcp)
	.route("/api/me/providers", providers)
	.route("/api/routine-triggers", routineTriggers) // trigger module
	.route("/api/routines", routines)
	.route("/api/groups", groups)
	.route("/api/me/avatars", avatars)
	.route("/api/me/usage", usage) // credits module
	.route("/api/me/test-payments", payments) // test payments module
	.route("/api/billing/webhook", billingWebhook) // billing module (no session: signed)
	.route("/api/computer/webhook", computerWebhook) // credits module (no session: signed)
	.route("/api/billing", billing) // billing module
	.route("/api/me", me)
	.route("/api/terminal", terminal)
	.route("/api/transcribe", transcribe)
	.get("/", (c) => c.text("ok"))
	.notFound((c) => c.json({ error: "Not found" }, 404))
	.onError((err, c) => {
		if (err instanceof HTTPException) return err.getResponse();
		// Credits module: any route that starts the computer can run out.
		if (err instanceof OutOfCredits) return c.json({ error: err.message }, 402);
		if (err instanceof ComputerMoving)
			return c.json({ error: err.message }, 409);
		console.error(c.get("requestId"), err);
		Sentry.captureException(err);
		return c.json({ error: "Internal Server Error" }, 500);
	});

// No SENTRY_DSN (local dev) = no-op.
Sentry.init({ dsn: process.env.SENTRY_DSN, tracesSampleRate: 0.1 });

export type AppType = typeof app;

export default {
	port: Number(process.env.PORT ?? 8787),
	// Hono's Bun WebSocket helper reads `env.server` when env has that key: on Vercel the object passed
	// here has a `server` key that isn't the Bun server, so hand it the real one (locally the same).
	fetch: (request: Request, server?: unknown) => app.fetch(request, { server }),
	websocket,
};

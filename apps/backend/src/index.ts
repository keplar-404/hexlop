import { ComputerMoving } from "@repo/shared/computer-boot";
import { OutOfCredits } from "@repo/shared/credits";
import * as Sentry from "@sentry/bun";
import { Hono } from "hono";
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
import { bodySize, noNul } from "./body";
import { chats } from "./chats";
import { myComputer } from "./computer";
import { computerSize } from "./computer-size";
import { computerWebhook } from "./computer-webhook"; // credits module
import { usage } from "./credits"; // credits module
import { files } from "./files";
import { groups } from "./groups";
import { library } from "./library/routes";
import { mcp } from "./mcp";
import { me } from "./me";
import { messengers } from "./messengers";
import { payments } from "./payments"; // test payments module
import { providers } from "./providers";
import { records } from "./records";
import { routineTriggers } from "./routine-triggers"; // trigger module
import { routines } from "./routines";
import { skills } from "./skills";
import { terminal } from "./terminal";
import { transcribe } from "./transcribe";

// Chained so the RPC client gets one inferred AppType (hono.dev/docs/guides/rpc).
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
	.use(bodySize)
	.use(noNul)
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
	.route("/api/library", library)
	.route("/api/me/skills", skills)
	.route("/api/me/mcp", mcp)
	.route("/api/me/providers", providers)
	.route("/api/me/messengers", messengers)
	.route("/api/routine-triggers", routineTriggers) // trigger module
	.route("/api/routines", routines)
	.route("/api/groups", groups)
	.route("/api/records", records)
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

// What every request body must pass: a size limit, and no NUL characters.
import type { MiddlewareHandler } from "hono";
import { bodyLimit } from "hono/body-limit";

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

// Largest real body is an 8,000-char memory note.
export const bodySize: MiddlewareHandler = (c, next) =>
	c.req.path === "/api/transcribe"
		? next()
		: // A provider's event can outgrow 64 KB (line items, risk data); a 413 would be retried forever.
			c.req.path === "/api/billing/webhook"
			? webhookBody(c, next)
			: c.req.path === "/api/me/skills" && c.req.method === "POST"
				? skillUpload(c, next)
				: small(c, next);

// Postgres text can't hold NUL: refuse it up front (400) instead of a database error (500).
// Hono caches the body, so routes still read it.
export const noNul: MiddlewareHandler = async (c, next) => {
	if (
		c.req.method !== "GET" &&
		c.req.header("content-type")?.includes("application/json") &&
		hasNul(await c.req.text())
	)
		return c.json({ error: "Invalid request." }, 400);
	await next();
};

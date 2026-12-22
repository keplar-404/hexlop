import { type AppUser, userFromBearer } from "@repo/shared/auth";
import { overLimit } from "@repo/shared/rate-limit";
import { createMiddleware } from "hono/factory";
import { db } from "./db";
import { limited, redis } from "./redis";

export const webUrl = process.env.WEB_URL ?? "http://localhost:3000";
export const isDev = process.env.NODE_ENV !== "production";
export const allowedOrigin = (o: string) =>
	o === webUrl ||
	(isDev && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o));

export type Env = { Variables: { user: AppUser } };

// Neon Auth signs users in; we only verify the Bearer token.
export const requireUser = createMiddleware<Env>(async (c, next) => {
	const user = await userFromBearer(c.req.header("authorization"));
	if (!user) return c.json({ error: "Unauthorized" }, 401);
	// Per-user counters, shared by every replica in Redis. Without Redis: reads in this
	// process's memory, writes in the shared Neon counter.
	const read = c.req.method === "GET" || c.req.method === "HEAD";
	const over = read
		? await limited(`api:${user.id}`, 240, 60_000)
		: redis()
			? await limited(`api-write:${user.id}`, 60, 60_000)
			: await overLimit(db, `api-write:${user.id}`, 60, 60_000);
	if (over) {
		return c.json({ error: "Too many requests" }, 429);
	}
	c.set("user", user);
	await next();
});

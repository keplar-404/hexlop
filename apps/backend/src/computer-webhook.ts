// Credits module: E2B calls this when a computer pauses or is killed (an idle timeout included), so the
// run is billed at once instead of on the user's next start. No session: the signature is the auth.
import { createHash, timingSafeEqual } from "node:crypto";
import { userComputer } from "@repo/shared/schema";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { db } from "./db";
import { enqueue } from "./jobs";

// E2B's scheme: base64(sha256(secret + body)) without padding (e2b.dev/docs/sandbox/lifecycle-events-webhooks).
export function signed(secret: string, body: string, sig: string) {
	const want = Buffer.from(
		createHash("sha256")
			.update(secret + body)
			.digest("base64")
			.replace(/=+$/, ""),
	);
	const got = Buffer.from(sig);
	return got.length === want.length && timingSafeEqual(got, want);
}

export const computerWebhook = new Hono().post("/", async (c) => {
	const secret = process.env.E2B_WEBHOOK_SECRET;
	if (!secret) return c.json({ error: "Not found" }, 404);
	const body = await c.req.text();
	if (!signed(secret, body, c.req.header("e2b-signature") ?? ""))
		return c.json({ error: "Bad signature" }, 401);
	const e = JSON.parse(body) as { type?: string; sandbox_id?: string };
	if (
		(e.type !== "sandbox.lifecycle.paused" &&
			e.type !== "sandbox.lifecycle.killed") ||
		!e.sandbox_id
	)
		return c.text("ok");
	const [row] = await db
		.select({ userId: userComputer.userId })
		.from(userComputer)
		.where(eq(userComputer.sandboxId, e.sandbox_id));
	// Queued (jobs.ts): billComputer reads the run from E2B's event log and charges each event
	// once (idempotent ids). Without Redis it runs here, and a failure answers 500 so E2B retries.
	if (row) await enqueue({ kind: "bill-computer", userId: row.userId });
	return c.text("ok");
});

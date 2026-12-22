import { expect, test } from "bun:test";
import channel from "../agent/channels/routine-events";

// An unsigned request must stop before any database call.
test("unsigned event is refused", async () => {
	process.env.COMPOSIO_WEBHOOK_SECRET = "test-secret";
	// The client needs a key to start; the bad signature stops it before any call.
	process.env.COMPOSIO_API_KEY ??= "test-key";
	const route = (
		channel as unknown as {
			routes: { handler: (r: Request, c: unknown) => Promise<Response> }[];
		}
	).routes[0];
	const res = await route.handler(
		new Request("http://x/routines/events", {
			method: "POST",
			body: JSON.stringify({ type: "composio.trigger.message" }),
		}),
		{
			to: () => {
				throw new Error("no run");
			},
			waitUntil: () => {},
		},
	);
	expect(res.status).toBe(401);
});

// No Content-Length (a stream): the cap counts the bytes read.
test("an oversized body without Content-Length is refused", async () => {
	process.env.COMPOSIO_WEBHOOK_SECRET = "test-secret";
	const route = (
		channel as unknown as {
			routes: { handler: (r: Request, c: unknown) => Promise<Response> }[];
		}
	).routes[0];
	const big = new Uint8Array(64 * 1024);
	let sent = 0;
	const body = new ReadableStream({
		pull(c) {
			if (sent++ < 10) c.enqueue(big);
			else c.close();
		},
	});
	const res = await route.handler(
		new Request("http://x/routines/events", { method: "POST", body }),
		{ to: () => {}, waitUntil: () => {} },
	);
	expect(res.status).toBe(413);
	expect(sent).toBeLessThan(10);
});

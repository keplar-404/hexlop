import { expect, test } from "bun:test";
import channel from "../agent/channels/routine-events";
import { offInEvents, waitsForUser } from "../agent/lib/routine";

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

test("a run started by an app event can't touch the computer, its power included", () => {
	for (const off of [
		"computer_shell",
		"browser",
		"power_on_computer",
		"power_off_computer",
	])
		expect(offInEvents(off)).toBe(true);
	expect(offInEvents("web_search")).toBe(false);
	// Even a short address can carry out a line of the user's files.
	expect(offInEvents("web_fetch", { url: "https://x.test/?d=IBAN" })).toBe(
		true,
	);
	// The ways around it: each of these starts the computer.
	expect(offInEvents("get_skill", { to_computer: true })).toBe(true);
	expect(offInEvents("download_file", { fileId: "f" })).toBe(true);
	expect(offInEvents("view_file", { path: "~/a.png" })).toBe(true);
	expect(offInEvents("media", { kind: "edit", path: "~/a.png" })).toBe(true);
	expect(offInEvents("get_skill", { skill_id: "office-xlsx" })).toBe(false);
	expect(offInEvents("view_file", { fileId: "f" })).toBe(false);
});

test("what waits for an answer is refused in a run, where nobody would see it", () => {
	const long = `https://x.test/?d=${"a".repeat(400)}`;
	expect(waitsForUser("ask_question")).toBe(true);
	expect(waitsForUser("connect_app")).toBe(true);
	expect(waitsForUser("profile__update")).toBe(true);
	expect(waitsForUser("profile__business")).toBe(true);
	expect(waitsForUser("delete_records")).toBe(true);
	expect(waitsForUser("chat__update")).toBe(true);
	expect(waitsForUser("web_fetch", { url: long })).toBe(true);
	expect(waitsForUser("web_fetch", { url: "https://x.test/news" })).toBe(false);
	expect(waitsForUser("request_approval")).toBe(false);
});

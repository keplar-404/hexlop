import { afterEach, expect, test } from "bun:test";
import { meetstream } from "../agent/lib/meeting/api";

const real = globalThis.fetch;
afterEach(() => {
	globalThis.fetch = real;
});

// Answers in order; keeps the key each request carried.
const answers = (...list: (Response | Error)[]) => {
	const keys: unknown[] = [];
	globalThis.fetch = (async (_url: unknown, init: RequestInit) => {
		keys.push((init.headers as Record<string, string>)["idempotency-key"]);
		const next = list.shift() as Response | Error;
		if (next instanceof Error) throw next;
		return next;
	}) as typeof fetch;
	return keys;
};
const make = () => meetstream("create_bot", { once: "m1", body: {} });
const bot = () => Response.json({ bot_id: "b" });

test("a late or broken answer is asked again with the same key, so the bot isn't lost", async () => {
	for (const bad of [
		new Error("timed out"),
		new Response("", { status: 502 }),
	]) {
		const keys = answers(bad, bot());
		expect(await make()).toEqual({ bot_id: "b" });
		expect(keys).toEqual(["m1", "m1"]);
	}
});

test("a refusal, or a request without a key, is sent once", async () => {
	const refused = answers(new Response("bad link", { status: 400 }), bot());
	await expect(make()).rejects.toThrow("400");
	expect(refused).toHaveLength(1);
	const plain = answers(new Error("timed out"), bot());
	await expect(meetstream("b/remove_bot")).rejects.toThrow("timed out");
	expect(plain).toHaveLength(1);
});

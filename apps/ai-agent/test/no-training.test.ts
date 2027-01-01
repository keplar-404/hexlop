import { afterEach, expect, test } from "bun:test";
import { openrouter } from "../agent/lib/media";

const real = globalThis.fetch;
afterEach(() => {
	globalThis.fetch = real;
});

// The privacy policy promises this: on our key, prompts only reach providers that don't train on them.
test("calls on our key refuse providers that train on prompts", async () => {
	const sent: Record<string, unknown>[] = [];
	globalThis.fetch = (async (_: string, init: RequestInit) => {
		sent.push(JSON.parse(String(init.body)));
		return new Response("{}");
	}) as unknown as typeof fetch;
	await openrouter("images", { model: "a/b" });
	await openrouter("images", { model: "a/b" }, 1000, "the-users-own-key");
	const allow = { sort: "latency", data_collection: "allow" };
	await openrouter("images", { model: "a/b", provider: allow });
	expect(sent[0].provider).toEqual({ data_collection: "deny" });
	expect(sent[1].provider).toBeUndefined();
	// A wish of the caller is kept, but never that one.
	expect(sent[2].provider).toEqual({
		sort: "latency",
		data_collection: "deny",
	});
});

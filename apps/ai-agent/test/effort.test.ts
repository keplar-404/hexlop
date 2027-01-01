import { expect, test } from "bun:test";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import type { Effort } from "@repo/shared/effort-names";
import { generateText, type LanguageModel } from "ai";
import { withEffort } from "../agent/lib/effort";

// The body a call would send, without sending it.
async function sent(
	make: (f: typeof fetch) => LanguageModel,
	effort?: Effort,
	ask = true,
) {
	let body: Record<string, unknown> = {};
	const model = make((async (_url: unknown, init?: RequestInit) => {
		body = JSON.parse(String(init?.body));
		return new Response("{}", { status: 400 });
	}) as unknown as typeof fetch);
	const picked = withEffort(model, effort);
	await generateText({
		model: picked.model,
		...(ask ? { reasoning: picked.reasoning } : {}),
		prompt: "hi",
		maxRetries: 0,
	}).catch(() => {});
	expect(body.model).toBe("m");
	return body;
}
const router = (fetch: typeof globalThis.fetch) =>
	createOpenRouter({ apiKey: "k", fetch })("m", {
		extraBody: { session_id: "s" },
	});
const compatible = (fetch: typeof globalThis.fetch) =>
	createOpenAICompatible({ name: "own", baseURL: "https://x.test", fetch })(
		"m",
	);

test("the picked level reaches OpenRouter and own providers, Max too", async () => {
	for (const effort of ["none", "low", "xhigh", "max"] as const) {
		const body = await sent(router, effort);
		expect(body.reasoning).toEqual({ effort });
		expect(body.session_id).toBe("s");
		expect((await sent(compatible, effort)).reasoning_effort).toBe(effort);
	}
});

test("no level, or a call that asks for none: the provider decides", async () => {
	expect((await sent(router)).reasoning).toBeUndefined();
	expect((await sent(compatible)).reasoning_effort).toBeUndefined();
	expect((await sent(router, "max", false)).reasoning).toBeUndefined();
});

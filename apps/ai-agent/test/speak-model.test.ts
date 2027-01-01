import { afterEach, expect, test } from "bun:test";
import { sentencesOf, withoutCalls } from "../agent/lib/voice/aloud";
import { speakModel } from "../agent/lib/voice/speak-model";

const real = globalThis.fetch;
afterEach(() => {
	globalThis.fetch = real;
});

const chunk = (delta: object, usage?: object) =>
	`data: ${JSON.stringify({ choices: [{ delta }], usage })}\n\n`;

// The text model writes `chunks`; the voice answers every sentence with its first letter, 3 bytes at a
// time, so pieces end inside a sample. The first sentence is the slowest.
function fake(chunks: string[], voice = 200) {
	const spoken: string[] = [];
	globalThis.fetch = (async (url: string, init: RequestInit) => {
		const body = JSON.parse(String(init.body));
		if (url.endsWith("chat/completions")) return new Response(chunks.join(""));
		spoken.push(body.input);
		if (voice !== 200) return new Response("no", { status: voice });
		await Bun.sleep(spoken.length === 1 ? 30 : 0);
		const byte = body.input.charCodeAt(0);
		return new Response(
			new ReadableStream({
				start(c) {
					c.enqueue(new Uint8Array(3).fill(byte));
					c.enqueue(new Uint8Array(3).fill(byte));
					c.close();
				},
			}),
		);
	}) as unknown as typeof fetch;
	return spoken;
}

test("text is cut into sentences, in Bengali too, and not inside a number", () => {
	expect(sentencesOf("It costs 3.5 dollars. Is that o")).toEqual({
		whole: ["It costs 3.5 dollars."],
		rest: "Is that o",
	});
	expect(sentencesOf("ভালো আছি। আপনি").whole).toEqual(["ভালো আছি।"]);
	expect(sentencesOf("Hi! 👍\nYes").whole).toEqual(["Hi!"]);
});

test("sentences are heard in order, in whole samples, and both models are paid", async () => {
	const spoken = fake([
		chunk({ content: "Aye. B" }),
		chunk({ content: "ye." }),
		chunk({}, { cost: 0.001 }),
	]);
	const heard: Buffer[] = [];
	const r = await speakModel(
		[],
		(pcm) => heard.push(pcm),
		new AbortController().signal,
	);
	expect(spoken).toEqual(["Aye.", "Bye."]);
	expect(heard.every((pcm) => pcm.length % 2 === 0)).toBe(true);
	expect(Buffer.concat(heard).toString()).toBe("AAAAAABBBBBB");
	expect(r.said).toBe("Aye. Bye.");
	expect(r.usd).toBeCloseTo(0.001 + (12 / 48_000) * 0.0003, 10);
});

test("a function call says nothing and still arrives whole", async () => {
	const call = (index: number, fn: object) =>
		chunk({ tool_calls: [{ index, function: fn }] });
	const spoken = fake([
		call(0, { name: "look_up", arguments: '{"que' }),
		call(0, { arguments: 'ry":"rain"}' }),
		chunk({}, { cost: 0.001 }),
	]);
	const r = await speakModel([], () => {}, new AbortController().signal);
	expect(r.calls).toEqual([{ name: "look_up", arg: "rain" }]);
	expect(spoken).toEqual([]);
});

test("spoken over, it stops and says no more", async () => {
	const stop = new AbortController();
	fake([chunk({ content: "Aye. Bye." }), chunk({}, { cost: 0.001 })]);
	const heard: Buffer[] = [];
	await speakModel(
		[],
		(pcm) => {
			heard.push(pcm);
			stop.abort();
		},
		stop.signal,
	);
	expect(heard.length).toBe(1);
});

test("a voice that fails is an error, never silence", async () => {
	fake([chunk({ content: "Aye." }), chunk({}, { cost: 0.001 })], 400);
	const signal = new AbortController().signal;
	await expect(speakModel([], () => {}, signal)).rejects.toThrow(
		"The voice failed",
	);
});

test("a first reaction is said before the answer and belongs to what was said", async () => {
	const spoken = fake([
		chunk({ content: "Aye! Bye." }),
		chunk({}, { cost: 0.001 }),
	]);
	const r = await speakModel(
		[{ role: "user", content: "x" }],
		() => {},
		new AbortController().signal,
		{ first: "Aye!" },
	);
	expect(spoken).toEqual(["Aye!", "Bye."]);
	expect(r.said).toBe("Aye! Bye.");
});

test("a function call written down as words is never said", () => {
	expect(
		withoutCalls(
			"দেখছি। call look_up(weather in Dhaka) call hand_over(email it) আমি শুরু করেছি।",
		),
	).toBe("দেখছি। আমি শুরু করেছি।");
	expect(withoutCalls("I'll call Rahim and look up the price.")).toBe(
		"I'll call Rahim and look up the price.",
	);
});

test("while a search runs it can't search again, but it can still start work", async () => {
	let sent: { tools: { function: { name: string } }[]; tool_choice?: unknown };
	globalThis.fetch = (async (_: string, init: RequestInit) => {
		sent = JSON.parse(String(init.body));
		return new Response(chunk({}, { cost: 0.001 }));
	}) as unknown as typeof fetch;
	const signal = new AbortController().signal;
	await speakModel([], () => {}, signal, { only: "no_search" });
	const names = sent!.tools.map((t) => t.function.name);
	expect(names).toContain("hand_over");
	expect(names).not.toContain("look_up");
	expect(sent!.tool_choice).toBeUndefined();
});

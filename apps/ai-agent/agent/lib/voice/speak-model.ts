import { openrouter } from "../media";
import { newAloud, sentencesOf, withoutCalls } from "./aloud";

// Gemini 3.5 Flash Lite made up a date in Bengali and wrote it in Latin letters (2027-01-01).
const MODEL = "google/gemini-3.1-flash-lite";

const text = (type: string) => ({ type, properties: {} as object });
const fn = (name: string, description: string, field?: string) => ({
	type: "function",
	function: {
		name,
		description,
		parameters: field
			? {
					...text("object"),
					properties: { [field]: { type: "string" } },
					required: [field],
				}
			: text("object"),
	},
});
export const TOOLS = [
	fn("look_up", "Search the web while you keep talking.", "query"),
	fn(
		"hand_over",
		"Pass on work you can't do by talking or searching, e.g. writing a document or using an app.",
		"task",
	),
	fn("hang_up", "The call is over: you both said goodbye."),
];

export type Message = {
	role: "system" | "user" | "assistant";
	content: unknown;
};
type Chunk = {
	choices?: {
		delta?: {
			content?: string | null;
			tool_calls?: {
				index: number;
				function?: { name?: string; arguments?: string };
			}[];
		};
	}[];
	usage?: { cost?: number };
};

// Every function of the call takes one text or nothing.
export const argOf = (json: string) => {
	try {
		return String(Object.values(JSON.parse(json || "{}"))[0] ?? "");
	} catch {
		return "";
	}
};

// Hears the sound itself and writes the answer, which is spoken sentence by sentence (aloud.ts).
// Speaks as it is written: each piece goes to `onSound` at once. Aborting stops it mid-word. `usd` is
// missing (NaN) when it was cut off before the bill came.
export async function speakModel(
	messages: Message[],
	onSound: (pcm: Buffer) => void,
	signal: AbortSignal,
	{
		only,
		first,
	}: {
		// This function and nothing else, no function at all, or all but a search: asked again while one
		// runs, it would search for the same thing for ever, but work asked for meanwhile must start.
		only?: "look_up" | "none" | "no_search";
		// Said at once, before the answer is there; the answer goes on from it.
		first?: string;
	} = {},
	// The user's own OpenRouter key; else ours.
	key?: string,
) {
	const aloud = newAloud(onSound, signal, key);
	let said = "";
	const say = (written: string) => {
		const sentence = withoutCalls(written);
		// The model may begin with the reaction again.
		if (said && sentence === first) return;
		said += `${sentence} `;
		aloud.say(sentence);
	};
	if (first) say(first);
	const body = {
		model: MODEL,
		stream: true,
		max_tokens: 1500,
		// Less thinking is no faster to notice, and it made up dates then (4 of 5; with "low" 0 of 6, 2027-01-01).
		reasoning: { effort: "low" },
		messages: first
			? [
					...messages.slice(0, -1),
					{
						role: "system",
						content: `You have just said "${first}" to these words. Go on right after it, without another reaction.`,
					},
					...messages.slice(-1),
				]
			: messages,
		tools:
			only === "no_search"
				? TOOLS.filter((t) => t.function.name !== "look_up")
				: TOOLS,
		...(only === "none" && { tool_choice: only }),
		...(only === "look_up" && {
			tool_choice: { type: "function", function: { name: only } },
		}),
	};
	const res = await openrouter("chat/completions", body, 60_000, key);
	if (!res.ok || !res.body)
		throw new Error(`The voice failed (${res.status}): ${await res.text()}`);
	const calls: { name: string; args: string }[] = [];
	let unsaid = "";
	let usd = Number.NaN;
	let half = "";
	const decoder = new TextDecoder();
	for await (const part of res.body) {
		if (signal.aborted) break;
		const lines = (half + decoder.decode(part, { stream: true })).split("\n");
		half = lines.pop() ?? "";
		for (const line of lines) {
			if (!line.startsWith("data: {")) continue;
			const chunk = JSON.parse(line.slice(6)) as Chunk;
			usd = chunk.usage?.cost ?? usd;
			const delta = chunk.choices?.[0]?.delta;
			const { whole, rest } = sentencesOf(unsaid + (delta?.content ?? ""));
			for (const sentence of whole) say(sentence);
			unsaid = rest;
			for (const c of delta?.tool_calls ?? []) {
				calls[c.index] ??= { name: "", args: "" };
				calls[c.index].name += c.function?.name ?? "";
				calls[c.index].args += c.function?.arguments ?? "";
			}
		}
	}
	say(unsaid);
	const spoken = await aloud.done();
	return {
		usd: usd + spoken,
		said: said.trim(),
		calls: signal.aborted
			? []
			: calls.map((c) => ({ name: c.name, arg: argOf(c.args) })),
	};
}

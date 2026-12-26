import { holdMedia, NO_CREDITS, openrouter } from "../media";

// Hears, thinks and speaks in one call: about 1 s to the first sound (2026-12-26), half of what
// speech to text, a text model and speech took together.
const MODEL = { id: "openai/gpt-audio-mini", voice: "alloy", usd: 0.002 };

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
const TOOLS = [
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
			audio?: { data?: string; transcript?: string };
			tool_calls?: {
				index: number;
				function?: { name?: string; arguments?: string };
			}[];
		};
	}[];
	usage?: { cost?: number };
};

// Every function of the call takes one text or nothing.
const argOf = (json: string) => {
	try {
		return String(Object.values(JSON.parse(json || "{}"))[0] ?? "");
	} catch {
		return "";
	}
};

// Speaks as it is written: each piece goes to `onSound` at once. Aborting stops it mid-word.
export async function answer(
	userId: string,
	messages: Message[],
	onSound: (pcm: Buffer) => void,
	signal: AbortSignal,
	// This function and nothing else, or no function at all.
	only?: "look_up" | "none",
) {
	const [hold, res] = await Promise.all([
		holdMedia(userId, MODEL.usd),
		openrouter("chat/completions", {
			model: MODEL.id,
			stream: true,
			max_tokens: 1500,
			modalities: ["text", "audio"],
			audio: { voice: MODEL.voice, format: "pcm16" },
			messages,
			tools: TOOLS,
			...(only && {
				tool_choice:
					only === "none"
						? only
						: { type: "function", function: { name: only } },
			}),
		}),
	]);
	const calls: { name: string; args: string }[] = [];
	let said = "";
	// Cut off before the bill came: pays the estimate.
	let usd = Number.NaN;
	try {
		if (!hold) {
			await res.body?.cancel();
			throw new Error(NO_CREDITS);
		}
		if (!res.ok || !res.body)
			throw new Error(`The voice failed (${res.status}): ${await res.text()}`);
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
				if (delta?.audio?.data)
					onSound(Buffer.from(delta.audio.data, "base64"));
				said += delta?.audio?.transcript ?? "";
				for (const c of delta?.tool_calls ?? []) {
					calls[c.index] ??= { name: "", args: "" };
					calls[c.index].name += c.function?.name ?? "";
					calls[c.index].args += c.function?.arguments ?? "";
				}
			}
		}
		await hold.pay(usd, "Call");
		return {
			said: said.trim(),
			calls: signal.aborted
				? []
				: calls.map((c) => ({ name: c.name, arg: argOf(c.args) })),
		};
	} finally {
		await hold?.free();
	}
}

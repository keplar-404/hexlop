import { openrouter } from "../media";
import { wholeSamples } from "./pieces";

// Speaks the caller's language by itself, Bengali too. USD per second: 25 sound tokens at $12 a million.
export const VOICE = {
	id: "google/gemini-3.8-flash-lite-tts",
	voice: "Puck",
	usd: 0.0003,
};
const BYTES_A_SECOND = 48_000;

// Whole sentences of what was written so far, and the rest. "3.5" isn't an end: a space must follow.
export function sentencesOf(text: string) {
	const parts = text.split(/(?<=[.?!।…]["”')]*)\s+|\n+/u);
	const rest = parts.pop() ?? "";
	return { whole: parts.filter(speakable), rest };
}
// The model sometimes writes a function call down as words too: nobody should hear that.
const CALL = /\b(?:call\s+)?(?:look_up|hand_over|hang_up)\b(?:\s*\([^)]*\))?/gi;
export const withoutCalls = (s: string) =>
	s
		.replace(CALL, "")
		.replace(/\s{2,}/g, " ")
		.trim();
const speakable = (s: string) => /[\p{L}\p{N}]/u.test(s);

// Says sentences one after the other; each is asked for at once, so the next is ready when one ends.
export function newAloud(
	onSound: (pcm: Buffer) => void,
	signal: AbortSignal,
	// The user's own OpenRouter key; else ours.
	key?: string,
) {
	const samples = wholeSamples();
	let bytes = 0;
	let last: Promise<unknown> = Promise.resolve();
	const play = async (asked: ReturnType<typeof openrouter>) => {
		const res = await asked;
		if (!res.ok || !res.body)
			throw new Error(`The voice failed (${res.status}): ${await res.text()}`);
		for await (const part of res.body) {
			if (signal.aborted) break;
			bytes += part.length;
			onSound(samples.add(Buffer.from(part)));
		}
	};
	return {
		say(sentence: string) {
			if (signal.aborted || !speakable(sentence)) return;
			const body = {
				model: VOICE.id,
				voice: VOICE.voice,
				input: sentence,
				response_format: "pcm",
			};
			const asked = openrouter("audio/speech", body, 60_000, key);
			// Each can fail before its turn comes; `done` still gets the error.
			asked.catch(() => {});
			last = last.then(() => play(asked));
			last.catch(() => {});
		},
		// What was heard, in USD: the speech answer itself doesn't say its cost.
		async done() {
			await last;
			return (bytes / BYTES_A_SECOND) * VOICE.usd;
		},
	};
}

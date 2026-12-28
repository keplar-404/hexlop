import type { VoiceLine } from "./line";
import type { Line } from "./prompt";
import { speakModel } from "./speak-model";

// What a person says while they think or look something up, so nobody sits in silence.
const WORDS = {
	think: ["Hmm.", "Let's see.", "Okay, so.", "Right, well."],
	wait: [
		"Give me one second.",
		"One moment, please.",
		"Bear with me a second.",
	],
	check: [
		"Just checking, give me a moment.",
		"Let me look that up, one second.",
		"One moment please, I'm checking that now.",
		"Hang on, let me check.",
	],
	work: [
		"Okay, give me a moment.",
		"I'm on it, one moment please.",
		"One second, let me get that started.",
	],
	still: [
		"Still looking, one more moment.",
		"Almost there, thanks for waiting.",
		"One minute please, I'm still on it.",
	],
};
type Kind = keyof typeof WORDS;
// After they stopped there is already a pause of 0.6 s; most answers start before this.
const THINK_MS = 800;
const WAIT_MS = 4500;

// Said once per server start in the call's own voice, on us (about $0.01 in all), then played at no cost
// and with no delay.
const clips = new Map<string, Buffer>();
let making: Promise<unknown> | undefined;
const plain = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, "");
async function make(words: string) {
	for (let tries = 0; tries < 3; tries++) {
		const sound: Buffer[] = [];
		const { said } = await speakModel(
			[
				{
					role: "system",
					content:
						"You are a voice actor. Say the user's line word for word and nothing else, relaxed and friendly, as in the middle of a phone call.",
				},
				{ role: "user", content: words },
			],
			(piece) => sound.push(piece),
			new AbortController().signal,
			"none",
		);
		if (plain(said) === plain(words))
			return void clips.set(words, Buffer.concat(sound));
	}
}
export const warmFillers = () => {
	making ??= Promise.all(
		Object.values(WORDS)
			.flat()
			.map((w) => make(w).catch((e) => console.error("filler not made", w, e))),
	);
	return making;
};

// ponytail: the clips are English, so in another language the model says it itself, a second later.
const ENGLISH = /\b(the|you|your|that|and|it's|what|this|is|i'm)\b/gi;
export const inEnglish = (lines: Line[]) => {
	const mine = lines.filter((l) => l.who === "you").slice(-2);
	return (
		(mine
			.map((l) => l.text)
			.join(" ")
			.match(ENGLISH)?.length ?? 0) >= 2
	);
};

export function newFillers(mouth: VoiceLine, lines: Line[]) {
	void warmFillers();
	let last = "";
	// The words it said, or nothing when it can't or needn't.
	const say = (kind: Kind) => {
		if (mouth.speaking() || !inEnglish(lines)) return;
		const ready = WORDS[kind].filter((w) => w !== last && clips.has(w));
		const words = ready[Math.floor(Math.random() * ready.length)];
		if (!words) return;
		last = words;
		mouth.say(clips.get(words) as Buffer);
		return words;
	};
	return {
		say,
		// Between their last word and the answer's first. Only after they spoke, never for news.
		thinking(since: number | undefined, signal: AbortSignal) {
			const at = (ms: number, kind: Kind) =>
				since === undefined
					? undefined
					: setTimeout(
							() => void (signal.aborted || say(kind)),
							since + ms - Date.now(),
						);
			const timers = [at(THINK_MS, "think"), at(WAIT_MS, "wait")];
			return { stop: () => timers.forEach(clearTimeout) };
		},
	};
}

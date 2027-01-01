import { mediaCredits } from "./credit-prices";
import { charge, credits, OutOfCredits, VOICE_MARKUP } from "./credits";
import type { Db } from "./db";
import { NO_TRAINING } from "./models";
import { ownOpenRouterKey } from "./own-openrouter";

// Whisper turbo wrote Bengali with some English down as Spanish and Turkish; this one got it right in the
// same real call, faster (2026-12-28). It also reads the m4a files of Slack and Safari.
const MODEL = "openai/gpt-4o-mini-transcribe";
// Only when the answer doesn't say what it cost.
const USD_PER_SECOND = 0.00003;
export const MAX_AUDIO_BYTES = 1024 * 1024;
export const VOICE_SECONDS_PER_DAY = 30 * 60;

// shortcut: length estimated at 4 KB a second (opus); decode it if quotas must be exact.
export const secondsOf = (bytes: number) => Math.ceil(bytes / 4000);

// Speech to text on the user's own OpenRouter key, else at VOICE_MARKUP times its cost (throws OutOfCredits
// when there are none). Null when the model failed.
export async function speechToText(
	db: Db,
	userId: string,
	audio: Uint8Array,
	format: string,
	label: string,
	seconds = secondsOf(audio.byteLength),
) {
	const own = await ownOpenRouterKey(db, userId);
	if (!own && (await credits(db, userId)).available <= 0)
		throw new OutOfCredits();
	const res = await fetch("https://openrouter.ai/api/v1/audio/transcriptions", {
		method: "POST",
		headers: {
			authorization: `Bearer ${own ?? process.env.OPENROUTER_API_KEY}`,
			"content-type": "application/json",
		},
		body: JSON.stringify({
			model: MODEL,
			input_audio: { data: Buffer.from(audio).toString("base64"), format },
			...(own ? {} : { provider: NO_TRAINING }),
		}),
		signal: AbortSignal.timeout(60_000),
	});
	if (!res.ok) {
		console.error("transcribe failed", res.status, await res.text());
		return null;
	}
	const { text, usage } = (await res.json()) as {
		text?: string;
		usage?: { cost?: number };
	};
	if (own) return text?.trim() ?? "";
	await charge(
		db,
		userId,
		`media:${crypto.randomUUID()}`,
		mediaCredits(usage?.cost ?? seconds * USD_PER_SECOND, VOICE_MARKUP),
		"media",
		label,
	);
	return text?.trim() ?? "";
}

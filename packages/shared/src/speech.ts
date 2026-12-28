import { mediaCredits } from "./credit-prices";
import { charge, VOICE_MARKUP } from "./credits";
import type { Db } from "./db";
import { NO_TRAINING } from "./models";

const MODEL = "openai/whisper-large-v3-turbo";
const USD_PER_SECOND = 0.00000333;
// The cheapest host refuses the m4a files Slack makes (mp4 is the same kind, from Safari); this one takes them.
const M4A_HOST = { order: ["groq"] };
export const MAX_AUDIO_BYTES = 1024 * 1024;
export const VOICE_SECONDS_PER_DAY = 30 * 60;

// shortcut: length estimated at 4 KB a second (opus); decode it if quotas must be exact.
export const secondsOf = (bytes: number) => Math.ceil(bytes / 4000);

// Speech to text at cost price: 1 credit per ~5 min. Null when the model failed.
export async function speechToText(
	db: Db,
	userId: string,
	audio: Uint8Array,
	format: string,
	label: string,
	seconds = secondsOf(audio.byteLength),
) {
	const res = await fetch("https://openrouter.ai/api/v1/audio/transcriptions", {
		method: "POST",
		headers: {
			authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
			"content-type": "application/json",
		},
		body: JSON.stringify({
			model: MODEL,
			input_audio: { data: Buffer.from(audio).toString("base64"), format },
			provider: {
				...NO_TRAINING,
				...(format === "m4a" || format === "mp4" ? M4A_HOST : {}),
			},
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

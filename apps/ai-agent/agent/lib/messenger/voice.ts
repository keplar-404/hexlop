import { OutOfCredits } from "@repo/shared/credits";
import { ownOpenRouterKey } from "@repo/shared/own-openrouter";
import { DAY_MS, overLimit } from "@repo/shared/rate-limit";
import {
	secondsOf,
	speechToText,
	VOICE_SECONDS_PER_DAY,
} from "@repo/shared/speech";
import { db } from "../db";

// A voice note as text, at the same price and daily limit as voice typing on the website. No audio: it was
// too long to take. `seconds` when the messenger says how long it is.
export async function spoken(
	userId: string,
	audio: Uint8Array | null,
	format: string,
	seconds = secondsOf(audio?.byteLength ?? 0),
): Promise<{ text: string } | { error: string }> {
	if (!audio)
		return {
			error: "That voice note is too long. Keep it under about 4 minutes.",
		};
	if (
		!(await ownOpenRouterKey(db(), userId)) &&
		(await overLimit(
			db(),
			`stt-day:${userId}`,
			VOICE_SECONDS_PER_DAY,
			DAY_MS,
			seconds,
		))
	)
		return { error: "Today's voice limit is used up. Type instead." };
	const text = await speechToText(
		db(),
		userId,
		audio,
		format,
		"Voice note",
		seconds,
	).catch((e) => {
		if (e instanceof OutOfCredits) return { error: e.message };
		throw e;
	});
	if (text && typeof text === "object") return text;
	if (text === null)
		return {
			error: "I can't listen to voice notes right now. Type it instead.",
		};
	return text
		? { text }
		: { error: "I couldn't hear anything in that. Try again or type it." };
}

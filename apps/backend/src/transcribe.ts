// Paid per second: 1 MB body, 1 call/2s/user, 30 min/user/day, 300/min total.

import { mediaCredits } from "@repo/shared/credit-prices";
import { charge, VOICE_MARKUP } from "@repo/shared/credits";
import { NO_TRAINING } from "@repo/shared/models";
import { DAY_MS } from "@repo/shared/rate-limit";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { type Env, requireUser } from "./auth";
import { db } from "./db";
import { limited, quota } from "./redis";

const MODEL = "openai/whisper-large-v3-turbo";
const USD_PER_SECOND = 0.00000333;
export const MAX_AUDIO_BYTES = 1024 * 1024;
const FORMATS: Record<string, string> = {
	"audio/webm": "webm",
	"audio/ogg": "ogg",
	"audio/mp4": "mp4",
};

export const transcribe = new Hono<Env>().use(requireUser).post(
	"/",
	bodyLimit({
		maxSize: MAX_AUDIO_BYTES,
		onError: (c) => c.json({ error: "The recording is too long." }, 413),
	}),
	async (c) => {
		const userId = c.get("user").id;
		if (
			(await limited(`stt:${userId}`, 1, 2000)) ||
			// Cost guard for all users together; high enough that a few busy users can't lock everyone out.
			(await limited("stt:all", 300, 60_000))
		)
			return c.json({ error: "Too many requests. Try again shortly." }, 429);
		const format = FORMATS[c.req.header("content-type")?.split(";")[0] ?? ""];
		if (!format) return c.json({ error: "Unsupported audio." }, 415);
		const audio = await c.req.arrayBuffer();
		if (audio.byteLength === 0) return c.json({ text: "" }, 200);
		// shortcut: length estimated at 4 KB a second (opus); decode it if quotas must be exact.
		const seconds = Math.ceil(audio.byteLength / 4000);
		if (await quota(`stt-day:${userId}`, 30 * 60, DAY_MS, seconds))
			return c.json({ error: "Today's voice limit is used up." }, 429);
		const res = await fetch(
			"https://openrouter.ai/api/v1/audio/transcriptions",
			{
				method: "POST",
				headers: {
					authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
					"content-type": "application/json",
				},
				body: JSON.stringify({
					model: MODEL,
					input_audio: { data: Buffer.from(audio).toString("base64"), format },
					provider: NO_TRAINING,
				}),
				signal: AbortSignal.timeout(60_000),
			},
		);
		if (!res.ok) {
			console.error("transcribe failed", res.status, await res.text());
			return c.json({ error: "Transcription failed." }, 502);
		}
		const { text } = (await res.json()) as { text?: string };
		// Voice typing: cost price, 1 credit per ~5 min of speech.
		await charge(
			db,
			userId,
			`media:${crypto.randomUUID()}`,
			mediaCredits(seconds * USD_PER_SECOND, VOICE_MARKUP),
			"media",
			"Voice typing",
		);
		return c.json({ text: text?.trim() ?? "" }, 200);
	},
);

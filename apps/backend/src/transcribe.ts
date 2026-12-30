// Paid per second: 1 MB body, 1 call/2s/user, 30 min/user/day, 300/min total.

import { ownOpenRouterKey } from "@repo/shared/own-openrouter";
import { DAY_MS } from "@repo/shared/rate-limit";
import {
	MAX_AUDIO_BYTES,
	secondsOf,
	speechToText,
	VOICE_SECONDS_PER_DAY,
} from "@repo/shared/speech";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { type Env, requireUser } from "./auth";
import { db } from "./db";
import { limited, quota } from "./redis";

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
		const seconds = secondsOf(audio.byteLength);
		if (
			!(await ownOpenRouterKey(db, userId)) &&
			(await quota(`stt-day:${userId}`, VOICE_SECONDS_PER_DAY, DAY_MS, seconds))
		)
			return c.json({ error: "Today's voice limit is used up." }, 429);
		const text = await speechToText(
			db,
			userId,
			new Uint8Array(audio),
			format,
			"Voice typing",
		);
		if (text === null) return c.json({ error: "Transcription failed." }, 502);
		return c.json({ text }, 200);
	},
);

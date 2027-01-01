import { falModel } from "@repo/shared/fal-models";
import { mediaModels, pickMediaModel } from "@repo/shared/models";
import { falOn } from "./fal";
import { type Ctx, saveBytes } from "./files";
import { openrouter } from "./media";
import { payFor } from "./media-pay";
import { source } from "./media-source";
import { music } from "./music";

type Input = {
	prompt?: string;
	path?: string;
	fileId?: string;
	model?: string;
};

// Text as speech, paid by `userId`.
export async function speak(
	userId: string,
	prompt: string,
	model?: string,
): Promise<{ mp3: Uint8Array } | { error: string }> {
	const m = pickMediaModel("speech", model);
	// About 15 characters a second of speech.
	const hold = await payFor(userId, prompt.length * m.price, {
		kind: "speech",
		amount: Math.ceil(prompt.length / 15),
	});
	if ("error" in hold) return hold;
	try {
		const res = await openrouter(
			"audio/speech",
			{
				model: m.id,
				input: prompt,
				voice: m.voice,
				response_format: "mp3",
			},
			60_000,
			hold.key,
		);
		if (!res.ok)
			return {
				error: `Speech failed (${res.status}): ${await res.text()}`,
			};
		const mp3 = new Uint8Array(await res.arrayBuffer());
		await hold.pay(prompt.length * m.price, `Speech · ${m.id}`);
		return { mp3 };
	} finally {
		await hold.free();
	}
}

export async function speech(
	ctx: Ctx,
	userId: string,
	{ prompt, model }: Input,
) {
	if (!prompt) return { error: "speech needs prompt" };
	const said = await speak(userId, prompt, model);
	return "error" in said
		? said
		: saveBytes(ctx, "speech.mp3", "audio/mpeg", said.mp3);
}

export async function makeMusic(
	ctx: Ctx,
	userId: string,
	{ prompt, model, picked }: Input & { picked: unknown },
) {
	if (!prompt) return { error: "music needs prompt" };
	if (falOn() && falModel("music", picked))
		return {
			error:
				"The user picked Mureka for music: use the `song` tool, and write the lyrics yourself.",
		};
	// The first model is only the default: with it the agent chooses a clip or a full song.
	const own = picked !== mediaModels.music[0].id && typeof picked === "string";
	const m = pickMediaModel("music", own ? picked : model);
	const hold = await payFor(userId, m.price, { kind: "music", amount: 1 });
	if ("error" in hold) return hold;
	try {
		const made = await music(prompt, m.id, hold.key);
		if ("error" in made) return made;
		await hold.pay(m.price, `Music · ${m.id}`);
		const saved = await saveBytes(ctx, "music.mp3", "audio/mpeg", made.mp3);
		return "error" in saved ? saved : { ...saved, lyrics: made.lyrics };
	} finally {
		await hold.free();
	}
}

export async function transcribe(
	ctx: Ctx,
	userId: string,
	{ path, fileId, model }: Input,
) {
	const audio = await source(ctx, { path, fileId }, 25 * 1024 * 1024);
	if ("error" in audio) return audio;
	if (!audio.type.startsWith("audio/") && !audio.type.startsWith("video/"))
		return { error: `${audio.type} is not audio.` };
	const t = pickMediaModel("transcribe", model);
	// shortcut: length estimated at 16 KB a second (128 kbps); read it with ffprobe if quotas matter more.
	const seconds = Math.ceil(audio.size / 16_000);
	const usd = seconds * t.price;
	const limit = { kind: "transcribe", amount: seconds } as const;
	const hold = await payFor(userId, usd, limit);
	if ("error" in hold) return hold;
	try {
		const res = await openrouter(
			"audio/transcriptions",
			{
				model: t.id,
				input_audio: {
					data: Buffer.from(audio.bytes).toString("base64"),
					format: audio.name.split(".").pop() ?? "mp3",
				},
			},
			60_000,
			hold.key,
		);
		if (!res.ok)
			return {
				error: `Transcription failed (${res.status}): ${await res.text()}`,
			};
		const { text } = (await res.json()) as { text?: string };
		await hold.pay(usd, `Transcription · ${t.id}`);
		return { file: audio.name, transcript: text ?? "" };
	} finally {
		await hold.free();
	}
}

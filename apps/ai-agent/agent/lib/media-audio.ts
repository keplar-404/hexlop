import { pickMediaModel } from "@repo/shared/models";
import { type Ctx, saveBytes } from "./files";
import { holdMedia, NO_CREDITS, openrouter, overQuota } from "./media";
import { DAILY, source } from "./media-source";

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
	// About 15 characters a second of speech.
	if (await overQuota(userId, "speech", Math.ceil(prompt.length / 15)))
		return { error: DAILY };
	const m = pickMediaModel("speech", model);
	const hold = await holdMedia(userId, prompt.length * m.price);
	if (!hold) return { error: NO_CREDITS };
	try {
		const res = await openrouter("audio/speech", {
			model: m.id,
			input: prompt,
			voice: m.voice,
			response_format: "mp3",
		});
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
	{ prompt, model }: Input,
) {
	if (!prompt) return { error: "music needs prompt" };
	if (await overQuota(userId, "music", 1)) return { error: DAILY };
	const m = pickMediaModel("music", model);
	const hold = await holdMedia(userId, m.price);
	if (!hold) return { error: NO_CREDITS };
	try {
		const made = await music(prompt, model);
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
	// shortcut: length estimated at 16 KB a second (128 kbps); read it with ffprobe if quotas matter more.
	if (await overQuota(userId, "transcribe", Math.ceil(audio.size / 16_000)))
		return { error: DAILY };
	const t = pickMediaModel("transcribe", model);
	const usd = (audio.size / 16_000) * t.price;
	const hold = await holdMedia(userId, usd);
	if (!hold) return { error: NO_CREDITS };
	try {
		const res = await openrouter("audio/transcriptions", {
			model: t.id,
			input_audio: {
				data: Buffer.from(audio.bytes).toString("base64"),
				format: audio.name.split(".").pop() ?? "mp3",
			},
		});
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

// Lyria audio output is stream-only: base64 MP3 in delta.audio.data.
async function music(prompt: string, model: string | undefined) {
	const res = await openrouter(
		"chat/completions",
		{
			model: pickMediaModel("music", model).id,
			messages: [{ role: "user", content: prompt }],
			modalities: ["text", "audio"],
			audio: { format: "mp3" },
			stream: true,
		},
		300_000,
	);
	if (!res.ok || !res.body)
		return { error: `Music failed (${res.status}): ${await res.text()}` };
	const chunks: string[] = [];
	let lyrics = "";
	let buffer = "";
	const decoder = new TextDecoder();
	for await (const part of res.body) {
		buffer += decoder.decode(part, { stream: true });
		const lines = buffer.split("\n");
		buffer = lines.pop() ?? "";
		for (const line of lines) {
			const data = line.startsWith("data: ") ? line.slice(6).trim() : "";
			if (!data || data === "[DONE]") continue;
			const delta = JSON.parse(data).choices?.[0]?.delta;
			if (delta?.audio?.data) chunks.push(delta.audio.data);
			if (delta?.audio?.transcript) lyrics += delta.audio.transcript;
			if (typeof delta?.content === "string") lyrics += delta.content;
		}
	}
	if (!chunks.length) return { error: "The music model returned no audio." };
	return {
		mp3: new Uint8Array(Buffer.from(chunks.join(""), "base64")),
		lyrics: lyrics.trim(),
	};
}

import { openrouter } from "./media";

// Lyria audio output is stream-only: base64 MP3 in delta.audio.data.
export async function music(prompt: string, model: string, key?: string) {
	const res = await openrouter(
		"chat/completions",
		{
			model,
			messages: [{ role: "user", content: prompt }],
			modalities: ["text", "audio"],
			audio: { format: "mp3" },
			stream: true,
		},
		300_000,
		key,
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

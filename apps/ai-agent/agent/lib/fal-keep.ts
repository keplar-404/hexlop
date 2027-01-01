import { cleanFileName, MAX_FILE_BYTES, typeOf } from "@repo/shared/files";
import { unzipEach } from "@repo/shared/unzip-each";
import { type Ctx, type SavedFile, saveBytes } from "./files";
import { type Section, timedLyrics } from "./song/lyrics";

type File = { url: string };
// What fal answers: a file, a zip of them, or only words.
type Result = {
	audio?: File;
	video?: File;
	zip_url?: string;
	midi_zip_url?: string | null;
	duration?: number | null;
	lyrics_sections?: Section[] | null;
};

const download = async (url: string) => {
	const res = await fetch(url, { signal: AbortSignal.timeout(300_000) });
	if (!res.ok || !res.body)
		throw new Error(`Downloading the result failed (${res.status})`);
	return res;
};

// Puts what fal made into the chat's files. `name`: without its ending.
export async function keepResult(ctx: Ctx, name: string, result: object) {
	const r = result as Result;
	const info = {
		...(r.duration ? { seconds: Math.round(r.duration / 1000) } : {}),
		...(r.lyrics_sections?.length
			? { timedLyrics: timedLyrics(r.lyrics_sections) }
			: {}),
	};
	const file = r.video ?? r.audio;
	if (file) {
		const res = await download(file.url);
		const saved = await saveBytes(
			ctx,
			r.video ? `${name}.mp4` : `${name}.mp3`,
			r.video ? "video/mp4" : "audio/mpeg",
			new Uint8Array(await res.arrayBuffer()),
		);
		return "error" in saved ? saved : { ...saved, ...info };
	}
	if (r.zip_url)
		return keepZips(
			ctx,
			name,
			[r.zip_url, r.midi_zip_url].filter((u) => !!u) as string[],
		);
	return r.lyrics_sections === undefined ? result : info;
}

async function keepZips(ctx: Ctx, name: string, urls: string[]) {
	const files: SavedFile[] = [];
	const notes: string[] = [];
	for (const url of urls) {
		const { body } = await download(url);
		const all = unzipEach(body as unknown as AsyncIterable<Uint8Array>, {
			files: 40,
			bytes: MAX_FILE_BYTES,
		});
		for await (const { path, bytes } of all) {
			const part = cleanFileName(path);
			// What a Mac adds to a zip.
			if (!part || part.startsWith(".") || path.startsWith("__MACOSX"))
				continue;
			const full = `${name} - ${part}`;
			const saved = await saveBytes(ctx, full, typeOf(part), bytes);
			if ("error" in saved) notes.push(`${part}: ${saved.error}`);
			else files.push(saved);
		}
	}
	return files.length
		? { files, notes }
		: { error: notes[0] ?? "The result was empty." };
}

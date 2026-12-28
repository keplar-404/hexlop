import { presignDownload } from "@repo/shared/r2-sign";
import type { SavedFile } from "./files";

// Messengers take about one message a second; the rest is in the chat on the website.
const MOST = 10;

// The files a tool made or shared for the user: its result is one file or holds a list of them.
// Not one it only looked at: that is often what the user just sent.
export function savedFiles(output: unknown, tool?: string): SavedFile[] {
	if (tool === "view_file") return [];
	const out = output as (SavedFile & { files?: unknown }) | undefined;
	const list = Array.isArray(out?.files) ? (out.files as SavedFile[]) : [out];
	return list
		.filter(
			(f): f is SavedFile => typeof f?.key === "string" && !!f.name && !!f.type,
		)
		.slice(0, MOST);
}

export async function readSaved(file: SavedFile) {
	const res = await fetch(await presignDownload(file.key, file.name), {
		signal: AbortSignal.timeout(60_000),
	});
	if (!res.ok) throw new Error(`file not read (${res.status})`);
	return res.arrayBuffer();
}

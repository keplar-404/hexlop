import { presignDownload } from "@repo/shared/r2-sign";
import type { SavedFile } from "./files";

// A tool's result when it is a file made or shared for the user.
export function savedFile(output: unknown): SavedFile | null {
	const file = output as SavedFile | undefined;
	return typeof file?.key === "string" && file.name && file.type ? file : null;
}

export async function readSaved(file: SavedFile) {
	const res = await fetch(await presignDownload(file.key, file.name), {
		signal: AbortSignal.timeout(60_000),
	});
	if (!res.ok) throw new Error(`file not read (${res.status})`);
	return res.arrayBuffer();
}

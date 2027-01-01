import { setCapped } from "./capped";
import { isProgram, NO_PROGRAMS } from "./file-guard";
import { nameOfKey } from "./files";
import { deleteFile, type Head, startOf } from "./r2";
import { presignDownload } from "./r2-sign";

const fine = new Map<string, true>();

// A file goes from the browser or the computer straight to R2, so it is checked when it is first used:
// a program that came in under another name is deleted and never handed on.
export async function storedFile(
	key: string,
): Promise<Omit<Head, "at"> | { error: string }> {
	const file = await startOf(key);
	if (!file) return { error: "No such file." };
	if (isProgram(file.start)) {
		await deleteFile(key);
		return { error: NO_PROGRAMS };
	}
	// An upload link works for a minute and could replace the file: only an older one is settled.
	if (Date.now() - file.at > 120_000) setCapped(fine, key, true, 10_000);
	return { size: file.size, type: file.type };
}

// The whole file, for sending it on.
export async function readStored(key: string) {
	const res = await fetch(await presignDownload(key, nameOfKey(key)), {
		signal: AbortSignal.timeout(60_000),
	});
	if (!res.ok) throw new Error(`file not read (${res.status})`);
	return {
		bytes: await res.arrayBuffer(),
		type: res.headers.get("content-type") ?? "application/octet-stream",
	};
}

// For links the website asks for again and again: one R2 read per file and server.
export const mayServe = async (key: string) =>
	fine.has(key) || !("error" in (await storedFile(key)));

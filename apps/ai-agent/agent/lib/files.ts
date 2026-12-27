import { isProgram, NO_PROGRAMS } from "@repo/shared/file-guard";
import {
	fileKey,
	MAX_FILE_BYTES,
	nameOfKey,
	ownsKey,
} from "@repo/shared/files";
import { presignDownload, presignUpload } from "@repo/shared/r2-sign";
import { DAY_MS, overLimit } from "@repo/shared/rate-limit";
import { storedFile } from "@repo/shared/stored-file";
import { overUploads } from "@repo/shared/uploads";
import { onComputer } from "./computer";
import { appUserId, db } from "./db";
import { chatOf } from "./file-chat";
import { type Ctx, NOT_SAVED, type SavedFile, shareMany } from "./files-share";

export type { Ctx, SavedFile };

type Failed = { error: string };

export async function fromComputer(
	ctx: Ctx,
	path: string,
): Promise<SavedFile | Failed> {
	const r = await shareMany(ctx, [path]);
	return "error" in r ? r : (r.saved[0] ?? { error: r.failed[0] });
}

export async function saveBytes(
	ctx: Ctx,
	name: string,
	type: string,
	bytes: Uint8Array,
): Promise<SavedFile | Failed> {
	const owner = await chatOf(ctx);
	if (!owner) return NOT_SAVED;
	if (bytes.byteLength > MAX_FILE_BYTES)
		return { error: "The result is over 100 MB." };
	if (isProgram(bytes)) return { error: NO_PROGRAMS };
	// Counted, never refused: it is made and paid for, and media has its own daily limits.
	await overUploads(db(), owner.userId, bytes.byteLength);
	const key = fileKey(owner.userId, owner.chatId, name);
	const url = await presignUpload(key, { name, type, size: bytes.byteLength });
	const res = await fetch(url, {
		method: "PUT",
		headers: { "content-type": type },
		body: bytes.slice(),
		signal: AbortSignal.timeout(120_000),
	});
	if (!res.ok) return { error: `Saving the file failed (${res.status}).` };
	return { key, name, size: bytes.byteLength, type };
}

// Name and link via stdin, never in the command: no shell injection.
const FETCH = `read -r d; read -r n; read -r u
mkdir -p "$HOME/$d" && curl -sfS --max-filesize ${MAX_FILE_BYTES} -o "$HOME/$d/$n" "$u" && echo "$HOME/$d/$n"`;

// A looping model can't copy files all day.
const COPIES_PER_DAY = 300;

// One of the user's own files (the id is a key under their prefix) onto the computer.
export async function r2ToComputer(
	ctx: Ctx,
	key: string,
	folder: string,
): Promise<{ path: string } | Failed> {
	const userId = appUserId(ctx.session.auth.current);
	if (!userId || !ownsKey(userId, key)) return { error: "No such file." };
	if (await overLimit(db(), `file-copy:${userId}`, COPIES_PER_DAY, DAY_MS))
		return { error: "Too many files were copied today. Try again tomorrow." };
	const file = await storedFile(key);
	if ("error" in file) return file;
	const name = nameOfKey(key);
	const url = await presignDownload(key, name, 60);
	const r = await onComputer(ctx, FETCH, {
		stdin: `${folder}\n${name}\n${url}`,
		timeoutMs: 300_000,
		signal: ctx.abortSignal,
	});
	return r.exitCode === 0
		? { path: r.stdout.trim() }
		: { error: `Copy to the computer failed: ${r.stderr.trim()}` };
}

// eve resends fileUrl on later calls, so it must last the session.
const SESSION_SECONDS = 7 * 24 * 60 * 60;

export async function viewLink(
	ctx: Ctx,
	{ path, fileId }: { path?: string; fileId?: string },
): Promise<(SavedFile & { url: string }) | Failed> {
	const userId = appUserId(ctx.session.auth.current);
	let file: SavedFile | Failed;
	if (fileId) {
		if (!userId || !ownsKey(userId, fileId)) return { error: "No such file." };
		const found = await storedFile(fileId);
		if ("error" in found) return found;
		file = { key: fileId, name: nameOfKey(fileId), ...found };
	} else if (path) file = await fromComputer(ctx, path);
	else return { error: "Give path or fileId." };
	if ("error" in file) return file;
	return {
		...file,
		url: await presignDownload(file.key, file.name, SESSION_SECONDS),
	};
}

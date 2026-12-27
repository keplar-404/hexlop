import {
	ALLOWED_FILE_TYPES,
	cleanFileName,
	fileKey,
	MAX_FILE_BYTES,
	typeOf,
} from "@repo/shared/files";
import { deleteFile } from "@repo/shared/r2";
import { presignUpload } from "@repo/shared/r2-sign";
import { storedFile } from "@repo/shared/stored-file";
import { overUploads, UPLOADS_USED_UP } from "@repo/shared/uploads";
import { onComputer } from "./computer";
import { db } from "./db";
import { chatOf } from "./file-chat";

export type Ctx = Parameters<typeof onComputer>[0] & {
	abortSignal?: AbortSignal;
};
export type SavedFile = {
	key: string;
	name: string;
	size: number;
	type: string;
};

export const NOT_SAVED = {
	error: "This chat isn't saved yet. Try again in a moment.",
};

// Paths via stdin, never in the command: no shell injection. One answer line for each path.
const LOCATE = `while IFS= read -r p; do
real=$(realpath -e -- "$p" 2>/dev/null) || { echo "No such file."; continue; }
case "$real" in "$HOME"/*|/home/shared/*|/tmp/*) ;; *) echo "Only files in your home, ~/Shared or /tmp can be shared."; continue;; esac
[ -f "$real" ] || { echo "Not a file."; continue; }
printf '%s %s\\n' "$(stat -c %s -- "$real")" "$real"
done`;
// Straight from the computer to R2, five at a time: the bytes never pass through our servers.
// -g: a name like a[1].png is a name, not a pattern.
const UPLOAD = `xargs -d '\\n' -n 3 -P 5 bash -c 'curl -g -sfS -T "$0" -H "Content-Type: $1" "$2"'`;
// An upload link lasts a minute.
const BATCH = 10;

type Ready = SavedFile & { path: string };

const readyOf = (
	line: string,
	owner: { userId: string; chatId: string },
): Ready | { error: string } => {
	const found = /^(\d+) (\/.+)$/.exec(line);
	if (!found) return { error: line || "No such file." };
	const size = Number(found[1]);
	const path = found[2] ?? "";
	const type = typeOf(path);
	const name = cleanFileName(path) ?? "file";
	if (size === 0) return { error: `${name} is empty.` };
	if (size > MAX_FILE_BYTES)
		return { error: "Files over 100 MB can't be shared." };
	if (!ALLOWED_FILE_TYPES.has(type))
		return { error: `${type} files can't be shared.` };
	const key = fileKey(owner.userId, owner.chatId, name);
	return { key, name, size, type, path };
};

// Saves files of the agent's computer in the chat's storage.
export async function shareMany(
	ctx: Ctx,
	paths: string[],
): Promise<{ saved: SavedFile[]; failed: string[] } | { error: string }> {
	const owner = await chatOf(ctx);
	if (!owner) return NOT_SAVED;
	const found = await onComputer(ctx, LOCATE, { stdin: paths.join("\n") });
	if (found.exitCode !== 0) return { error: found.stderr.trim() };
	const lines = found.stdout.trim().split("\n");
	const ready: Ready[] = [];
	const failed: string[] = [];
	for (const line of lines) {
		const file = readyOf(line, owner);
		if ("error" in file) failed.push(file.error);
		else ready.push(file);
	}
	const bytes = ready.reduce((sum, f) => sum + f.size, 0);
	if (
		ready.length &&
		(await overUploads(db(), owner.userId, bytes, ready.length))
	)
		return { error: UPLOADS_USED_UP };
	const saved: SavedFile[] = [];
	for (let i = 0; i < ready.length; i += BATCH) {
		const batch = ready.slice(i, i + BATCH);
		const urls = await Promise.all(batch.map((f) => presignUpload(f.key, f)));
		const sent = await onComputer(ctx, UPLOAD, {
			stdin: batch.map((f, n) => `${f.path}\n${f.type}\n${urls[n]}`).join("\n"),
			timeoutMs: 300_000,
			signal: ctx.abortSignal,
		});
		await Promise.all(
			batch.map(async ({ path, ...file }) => {
				const landed = await storedFile(file.key).catch(() => null);
				if (
					landed &&
					"size" in landed &&
					landed.size === file.size &&
					landed.type === file.type
				)
					return saved.push(file);
				await deleteFile(file.key).catch(() => {});
				const why = landed && "error" in landed ? landed.error : "";
				failed.push(
					`${file.name}: ${why || sent.stderr.trim() || "upload failed"}`,
				);
			}),
		);
	}
	// In the order asked for: part 1 before part 2.
	const at = new Map(ready.map((f, n) => [f.key, n]));
	saved.sort((a, b) => (at.get(a.key) ?? 0) - (at.get(b.key) ?? 0));
	return { saved, failed };
}

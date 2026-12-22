import { deleteFile } from "@repo/shared/r2";
import { type Ctx, viewLink } from "./files";

export const DAILY =
	"You reached today's limit for this kind of media. Try again tomorrow.";

// An attached file (`fileId`) or a computer file (`path`), read into memory up to `maxBytes`.
export async function source(
	ctx: Ctx,
	input: { path?: string; fileId?: string },
	maxBytes: number,
) {
	const file = await viewLink(ctx, input);
	if ("error" in file) return file;
	if (file.size > maxBytes)
		return { error: `The file is over ${maxBytes / 1024 / 1024} MB.` };
	const res = await fetch(file.url, { signal: AbortSignal.timeout(60_000) });
	const bytes = res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
	// A computer file only passed through R2 to be read here: don't keep it there.
	if (input.path) await deleteFile(file.key).catch(() => {});
	if (!bytes) return { error: `Reading the file failed (${res.status}).` };
	return { ...file, bytes };
}

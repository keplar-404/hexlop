// Chat models take only these as files; any other type fails the call, which ends the whole session.
const SEEN = /^(image\/(png|jpeg|gif|webp)|application\/pdf)$/;
export const canSee = (type: string) => SEEN.test(type);

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_CHARS = 60_000;

const NOT_TEXT =
	"This file can't be looked at directly. Copy it to your computer with `download_file` and open or convert it there.";

// The words of a text file, whatever its type says (code and logs are often "octet-stream").
export function textOf(
	bytes: Uint8Array,
): { text: string } | { error: string } {
	let text: string;
	try {
		text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
	} catch {
		return { error: NOT_TEXT };
	}
	if (text.includes("\0")) return { error: NOT_TEXT };
	return {
		text:
			text.length > MAX_CHARS
				? `${text.slice(0, MAX_CHARS)}\n[Cut: the first ${MAX_CHARS} of ${text.length} characters. Read the rest on your computer.]`
				: text,
	};
}

export async function readText(file: { url: string; size: number }) {
	if (file.size > MAX_BYTES) return { error: NOT_TEXT };
	const got = await fetch(file.url, { signal: AbortSignal.timeout(60_000) });
	if (!got.ok) return { error: `Reading the file failed (${got.status}).` };
	return textOf(new Uint8Array(await got.arrayBuffer()));
}

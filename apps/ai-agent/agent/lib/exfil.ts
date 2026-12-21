// A URL whose query or path is long enough to smuggle data out (search pages and articles are short).
// ponytail: a length heuristic; a per-turn "read private data, then fetched" check if this misfires.
const EXFIL_CHARS = 300;
export function exfilShaped(input: unknown) {
	const raw = (input as { url?: unknown } | undefined)?.url;
	if (typeof raw !== "string") return false;
	try {
		const u = new URL(raw);
		return u.search.length + u.pathname.length > EXFIL_CHARS;
	} catch {
		return false;
	}
}

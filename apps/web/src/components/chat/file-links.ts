import { api } from "@/lib/api";

// Signed file links, reused across cards and reloads (sessionStorage).
const KEY = "hexlop.links";
// Signed links stay valid for at least their window (r2.ts presignDownload): 5 min for
// downloads, 1 hour for inline media (backend files.ts). Reuse each a little less.
const TTL = 4 * 60_000;
const INLINE_TTL = 55 * 60_000;
const links = new Map<string, { url: Promise<string | null>; at: number }>();
let saved: Record<string, { url: string; at: number }> = {};
try {
	saved = JSON.parse(sessionStorage.getItem(KEY) ?? "{}");
} catch {}
// The link if it's already known, without waiting: a card that remounts can draw at once.
export function linkNow(key: string, inline?: boolean) {
	const old = saved[`${key}|${inline ?? false}`];
	return old && Date.now() - old.at < (inline ? INLINE_TTL : TTL)
		? old.url
		: null;
}
export function link(key: string, inline?: boolean) {
	const id = `${key}|${inline ?? false}`;
	const ttl = inline ? INLINE_TTL : TTL;
	const hit = links.get(id);
	if (hit && Date.now() - hit.at < ttl) return hit.url;
	const old = saved[id];
	if (old && Date.now() - old.at < ttl) return Promise.resolve(old.url);
	const at = Date.now();
	const url = api.api.files
		.$get({ query: inline ? { key, inline: "1" } : { key } })
		.then(async (r) => (r.ok ? (await r.json()).url : null))
		.catch(() => null);
	links.set(id, { url, at });
	void url.then((u) => {
		if (!u) return;
		for (const [k, v] of Object.entries(saved))
			if (Date.now() - v.at >= INLINE_TTL) delete saved[k];
		saved[id] = { url: u, at };
		try {
			sessionStorage.setItem(KEY, JSON.stringify(saved));
		} catch {}
	});
	return url;
}

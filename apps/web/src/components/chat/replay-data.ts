"use client";

import { api } from "@/lib/api";
import { idb, owner } from "@/lib/idb";

export type Replay = { key: string; name: string; title?: string };

// A replay never changes (each one gets a new key), so it's fetched from R2 once.
// ponytail: copies of deleted chats stay in IndexedDB; prune if storage matters.
const DB = "hexlop-replays";

const memory = new Map<string, Promise<string | null>>();

export const signed = (key: string) =>
	api.api.files
		.$get({ query: { key } })
		.then(async (r) => (r.ok ? (await r.json()).url : null))
		.catch(() => null);

export function loadReplay(key: string) {
	let hit = memory.get(key);
	if (!hit) {
		hit = (async () => {
			const id = `${await owner()}|${key}`;
			const kept = await idb<string | undefined>(DB, "readonly", (s) =>
				s.get(id),
			).catch(() => undefined);
			if (kept) return kept;
			const url = await signed(key);
			const res = url ? await fetch(url).catch(() => null) : null;
			if (!res?.ok) return null;
			const html = await res.text();
			void idb(DB, "readwrite", (s) => s.put(html, id)).catch(() => {});
			return html;
		})();
		memory.set(key, hit);
		// A failure isn't cached: the next open retries.
		void hit.then((h) => h === null && memory.delete(key));
	}
	return hit;
}

// Scripts only where a stuck page runs in its own process (tested: Chrome, Edge desktop).
// Elsewhere (Safari, Firefox, phones) the page shows without scripts, so it can't freeze the chat.
export function scriptsAllowed() {
	const ua = (
		navigator as Navigator & {
			userAgentData?: { mobile: boolean; brands: { brand: string }[] };
		}
	).userAgentData;
	return !!ua && !ua.mobile && ua.brands.some((b) => b.brand === "Chromium");
}

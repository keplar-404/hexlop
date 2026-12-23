import { useEffect } from "react";
import { create } from "zustand";
import { idb as openIdb, owner } from "@/lib/idb";
import type { ListRes, RoutinePage } from "./data";

async function readSaved<T>(key: string): Promise<T | undefined> {
	try {
		const [me, hit] = await Promise.all([
			owner(),
			idb<{ owner: string; data: T } | undefined>("readonly", (s) =>
				s.get(key),
			),
		]);
		if (!hit || !me || hit.owner !== me) return undefined;
		return hit.data;
	} catch {
		return undefined;
	}
}

async function save(key: string, data: unknown) {
	try {
		const me = await owner();
		if (me) await idb("readwrite", (s) => s.put({ owner: me, data }, key));
	} catch {}
}

// One store shared by every screen
type Entry = { data?: unknown; at: number; error?: boolean };

export const idb = <T>(
	mode: IDBTransactionMode,
	op: (s: IDBObjectStore) => IDBRequest,
) => openIdb<T>("hexlop-routines", mode, op);

export const useStore = create<{ entries: Record<string, Entry> }>(() => ({
	entries: {},
}));

const put = (key: string, patch: Partial<Entry>) =>
	useStore.setState((s) => ({
		entries: {
			...s.entries,
			[key]: {
				...s.entries[key],
				...patch,
				at: patch.at ?? s.entries[key]?.at ?? 0,
			},
		},
	}));

const loading = new Map<string, Promise<void>>();

function syncBadge(key: string, data: unknown) {
	if (!key.startsWith("routine:")) return;
	const page = data as RoutinePage;
	const list = useStore.getState().entries.list?.data as ListRes | undefined;
	if (!list) return;
	put("list", {
		data: {
			routines: list.routines.map((r) =>
				r.id === page.routine.id
					? {
							...r,
							name: page.routine.name,
							enabled: page.routine.enabled,
							needs: page.stats.needsYou,
						}
					: r,
			),
		},
	});
}

export function load<T>(key: string, fetcher: () => Promise<T>, force = false) {
	const e = useStore.getState().entries[key];
	if (loading.has(key) || (!force && e && Date.now() - e.at < FRESH_MS))
		return loading.get(key);
	if (e?.data === undefined)
		void readSaved<T>(key).then((saved) => {
			if (
				saved !== undefined &&
				useStore.getState().entries[key]?.data === undefined
			)
				put(key, { data: saved });
		});
	const p = fetcher()
		.then((data) => {
			put(key, { data, at: Date.now(), error: false });
			void save(key, data);
			syncBadge(key, data);
		})
		.catch(() => put(key, { error: true }))
		.finally(() => loading.delete(key));
	loading.set(key, p);
	return p;
}

export function useEntry<T>(
	key: string | undefined,
	fetcher: () => Promise<T>,
	pollMs?: (data: T | undefined) => number | undefined,
) {
	const e = useStore((s) => (key ? s.entries[key] : undefined));
	const data = e?.data as T | undefined;
	const every = pollMs?.(data);
	// biome-ignore lint/correctness/useExhaustiveDependencies: one load per key; refresh on focus
	useEffect(() => {
		if (!key) return;
		void load(key, fetcher);
		const onFocus = () => void load(key, fetcher);
		window.addEventListener("focus", onFocus);
		return () => window.removeEventListener("focus", onFocus);
	}, [key]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: restart only when the rate changes
	useEffect(() => {
		if (!key || !every) return;
		const t = setInterval(() => {
			if (document.visibilityState === "visible") void load(key, fetcher, true);
		}, every);
		return () => clearInterval(t);
	}, [key, every]);
	return { data, error: e?.error === true && data === undefined };
}

export const json = async <T>(res: Response) => {
	if (!res.ok) throw new Error(String(res.status));
	return (await res.json()) as T;
};

export const FRESH_MS = 30_000;

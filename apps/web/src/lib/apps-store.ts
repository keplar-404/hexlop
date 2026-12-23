// Saves app list pages in the browser for 6 hours, so settings and the
// prompt bar open without asking the backend (or Composio) again.
const KEY = "hexlop.apps.v2";
const TTL = 6 * 3_600_000;

type Store = { t: number; pages: Record<string, unknown> };

function read(): Store {
	try {
		const s: Store = JSON.parse(localStorage.getItem(KEY) ?? "");
		if (Date.now() - s.t < TTL) return s;
	} catch {}
	return { t: Date.now(), pages: {} };
}

export const savedApps = <T>(key: string) => read().pages[key] as T | undefined;

export function saveApps(key: string, page: unknown) {
	const s = read();
	s.pages[key] = page;
	try {
		localStorage.setItem(KEY, JSON.stringify(s));
	} catch {} // full storage: the next visit asks the backend again
}

export const dropApps = () => localStorage.removeItem(KEY);

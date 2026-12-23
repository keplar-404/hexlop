import type { Use } from "./monitor-data";

export const COLS = 60;
export const STEP_MS = 10_000; // one column: 60 of them are the last 10 minutes

export type Column = { cpu: number; mem: number; ago: number; at: number };

// The last 10 minutes as fixed columns, oldest first, counted back from the newest reading (the
// server's clock, so a wrong clock on the user's side doesn't matter). No reading: undefined, the
// computer was off or not made yet.
export function columnsOf(history: Use["history"]): (Column | undefined)[] {
	const end = history.at(-1)?.t ?? 0;
	const sums = Array.from({ length: COLS }, () => ({ cpu: 0, mem: 0, n: 0 }));
	for (const p of history) {
		const s = sums[COLS - 1 - Math.floor((end - p.t) / STEP_MS)];
		if (!s) continue;
		s.cpu += p.cpu;
		s.mem += p.mem;
		s.n++;
	}
	return sums.map((s, i) => {
		const ago = (COLS - 1 - i) * STEP_MS;
		return s.n
			? {
					cpu: Math.round(s.cpu / s.n),
					mem: Math.round(s.mem / s.n),
					ago,
					at: end - ago,
				}
			: undefined;
	});
}

// "Now", "40 sec ago", "3 min ago", "3 min 20 sec ago".
export function agoText(ms: number) {
	const min = Math.floor(ms / 60_000);
	const sec = Math.round((ms % 60_000) / 1000);
	if (!min && !sec) return "Now";
	return `${[min && `${min} min`, sec && `${sec} sec`].filter(Boolean).join(" ")} ago`;
}

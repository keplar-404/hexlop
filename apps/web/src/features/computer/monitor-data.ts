"use client";

import type { InferResponseType } from "hono/client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

const get = api.api.me.computer.usage.$get;
export type Monitor = InferResponseType<typeof get, 200>;
export type Use = NonNullable<Monitor["use"]>;

// It was turned on or off here, or has a new address (its size changed): open live views follow.
export const COMPUTER_CHANGED = "hexlop:computer-changed";

const POLL_MS = 5_000;

// Live numbers, read every 5 s while the section is open and the tab is visible. The plan, credits and
// size travel in a locked note from the server, sent back with each read so it needn't ask the database.
// No note = read again: on opening, after a change here, and a few reads after the computer goes on or
// off (its run is billed by then).
export function useMonitor() {
	const [data, setData] = useState<Monitor>();
	const [failed, setFailed] = useState(false);
	const last = useRef<{ state?: string; reads: number; note?: string }>({
		reads: 0,
	});
	const sent = useRef(0);
	const oldest = useRef(0); // answers to reads sent before this one are out of date
	const load = useCallback(async (fresh: boolean) => {
		const id = ++sent.current;
		if (fresh) {
			oldest.current = id;
			last.current.note = undefined;
		}
		const { note } = last.current;
		const r = await get({ header: note ? { "x-note": note } : {} }).catch(
			() => undefined,
		);
		const next = r?.ok
			? ((await r.json().catch(() => undefined)) as Monitor | undefined)
			: undefined;
		if (id < oldest.current) return true;
		setFailed(!next);
		if (!next) return false;
		oldest.current = id;
		const { state, reads } = last.current;
		last.current = {
			state: next.state,
			note: next.note ?? note,
			reads: next.state === state ? reads + 1 : 0,
		};
		setData(next);
		return true;
	}, []);
	const read = useCallback(() => load(true), [load]);
	useEffect(() => {
		let t: ReturnType<typeof setTimeout>;
		let live = true;
		const tick = async (first?: boolean) => {
			if (first || !document.hidden)
				await load(!!first || last.current.reads === 3);
			if (live) t = setTimeout(tick, POLL_MS);
		};
		void tick(true);
		return () => {
			live = false;
			clearTimeout(t);
		};
	}, [load]);
	return { data, failed, read };
}

export const gb = (bytes: number) => (bytes / 1024 ** 3).toFixed(1);
export const mb = (n: number) =>
	n < 1000 ? `${n} MB` : `${(n / 1024).toFixed(1)} GB`;

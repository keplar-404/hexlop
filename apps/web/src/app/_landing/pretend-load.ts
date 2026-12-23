"use client";

import { SIZES, type Size } from "@repo/shared/computer-sizes";
import { useEffect, useRef, useState } from "react";
import { COLS, STEP_MS } from "@/features/computer/load-columns";
import type { Use } from "@/features/computer/monitor-data";

// Made-up work for the demo: the same amount whatever the size, so a bigger computer shows less load.
function reading(i: number, t: number, size: Size) {
	const { cpu, gb } = SIZES[size];
	const wave = Math.sin(i / 4) + Math.sin(i / 1.7) * 0.6 + Math.sin(i / 9);
	const share = (used: number, of: number) =>
		Math.round(Math.min(98, Math.max(4, (used / of) * 100)));
	return {
		t,
		cpu: share(1.7 + wave * 0.6, cpu),
		mem: share(2.4 + Math.sin(i / 14) * 0.5, gb),
	};
}

// The last 10 minutes, one column a second so there is something to watch. Empty until the page runs
// (the server's clock would differ), and still for people who ask for less motion.
export function usePretendLoad(on: boolean, size: Size) {
	const [history, setHistory] = useState<Use["history"]>([]);
	const step = useRef(COLS);
	const pick = useRef({ on, size });
	pick.current = { on, size };
	useEffect(() => {
		const start = Date.now() - COLS * STEP_MS;
		setHistory(
			Array.from({ length: COLS }, (_, i) =>
				reading(i, start + i * STEP_MS, pick.current.size),
			),
		);
		if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		const timer = setInterval(() => {
			const { on, size } = pick.current;
			if (document.hidden) return;
			const i = step.current++;
			setHistory((h) => [
				...h.slice(1 - COLS),
				{
					...reading(i, start + i * STEP_MS, size),
					...(!on && { cpu: 0, mem: 0 }),
				},
			]);
		}, 1000);
		return () => clearInterval(timer);
	}, []);
	return history;
}

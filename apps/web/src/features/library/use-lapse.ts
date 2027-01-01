import { useEffect, useRef, useState } from "react";
import type { Node } from "./graph-filter";

const LAPSE_MS = 12_000;

// Plays the graph growing file by file. While it plays, only what had come by `until` is shown.
export function useLapse(nodes: Node[] | undefined) {
	const [until, setUntil] = useState<number>();
	const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
	useEffect(() => () => timers.current.forEach(clearTimeout), []);
	function play() {
		if (!nodes) return;
		timers.current.forEach(clearTimeout);
		const times = [...new Set(nodes.map((d) => d.born))].sort((a, b) => a - b);
		const wait = Math.min(700, LAPSE_MS / times.length);
		timers.current = times.map((at, i) =>
			setTimeout(
				() => setUntil(i === times.length - 1 ? undefined : at),
				i * wait,
			),
		);
	}
	return { until, play };
}

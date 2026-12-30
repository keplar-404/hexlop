import { useEffect, useRef, useState } from "react";
import type { makeGraph } from "./graph-draw";
import {
	DEFAULTS,
	type Node,
	type Settings,
	type toGraph,
	visible,
} from "./graph-filter";

// Puts the graph on a canvas inside `box` and keeps it in step with the settings.
export function useCanvas(
	all: ReturnType<typeof toGraph> | null | undefined,
	settings: Settings,
	until: number | undefined,
	onPick: (node: Node | null) => void,
) {
	const box = useRef<HTMLDivElement>(null);
	const drawn = useRef<ReturnType<typeof makeGraph>>(undefined);
	const pick = useRef(onPick);
	pick.current = onPick;
	const [ready, setReady] = useState(false);

	useEffect(() => {
		const el = box.current;
		if (!el) return;
		let gone = false;
		let size: ResizeObserver | undefined;
		// Needs a real canvas, so it is loaded in the browser only.
		void import("./graph-draw").then(({ makeGraph }) => {
			if (gone) return;
			const made = makeGraph(el, DEFAULTS, (d) => pick.current(d));
			drawn.current = made;
			size = new ResizeObserver(() => {
				made.graph.width(el.clientWidth).height(el.clientHeight);
				made.fit();
			});
			size.observe(el);
			setReady(true);
		});
		return () => {
			gone = true;
			size?.disconnect();
			drawn.current?.stop();
			drawn.current = undefined;
		};
	}, []);
	useEffect(() => {
		if (ready) drawn.current?.apply(settings);
	}, [ready, settings]);
	const { search, hidden, orphans } = settings;
	useEffect(() => {
		if (ready && all)
			drawn.current?.show(visible(all, { search, hidden, orphans }, until));
	}, [ready, all, search, hidden, orphans, until]);

	return { box, unpick: () => drawn.current?.unpick() };
}

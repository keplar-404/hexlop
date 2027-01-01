import type ForceGraph from "force-graph";
import type { Link, Node } from "./graph-filter";

const LOOKS = [300, 1_200, 2_800, 5_000];

// Keeps the whole graph in view while its dots still find their place, until the user moves it.
export function makeFit(box: HTMLElement, graph: ForceGraph<Node, Link>) {
	let timers: ReturnType<typeof setTimeout>[] = [];
	const stop = () => {
		timers.forEach(clearTimeout);
		timers = [];
	};
	box.addEventListener("pointerdown", stop);
	box.addEventListener("wheel", stop, { passive: true });
	const fit = () => {
		stop();
		timers = LOOKS.map((at) =>
			setTimeout(() => {
				graph.zoomToFit(500, 56);
			}, at),
		);
	};
	return { fit, stop };
}

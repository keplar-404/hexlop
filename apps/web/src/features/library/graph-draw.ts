// The graph on a canvas: how it moves, what lights up. graph-paint.ts draws the dots and names.
import ForceGraph from "force-graph";
import {
	idOf,
	type Link,
	type Node,
	neighbours,
	type Settings,
} from "./graph-filter";
import { makeFit } from "./graph-fit";
import { FORCES, setForces } from "./graph-forces";
import { colorOfDot, lineColor } from "./graph-kinds";
import { paintDot, paintNames } from "./graph-paint";
import { dotAt, pickByPlace } from "./graph-pick";

const FADED = 0.1;
// One name for this many square pixels: a narrow panel shows fewer.
const ROOM = 9_000;

export function makeGraph(
	box: HTMLElement,
	first: Settings,
	onPick: (node: Node | null) => void,
) {
	const css = getComputedStyle(box);
	const ink = css.getPropertyValue("--foreground").trim() || "#f5f5f5";
	const back = css.getPropertyValue("--background").trim() || "#000000";
	let s = first;
	let near = new Map<string, Set<string>>();
	let nodes: Node[] = [];
	let picked: string | undefined;
	let over: string | undefined;
	let dim = 0; // 0: nothing pointed at, 1: the rest is fully faded; moves a little each frame

	const hot = () => over ?? picked;
	const lit = () => {
		const id = hot();
		return id === undefined ? undefined : (near.get(id) ?? new Set([id]));
	};
	const ties = (d: Node) => (near.get(d.id)?.size ?? 1) - 1;
	const radius = (d: Node) =>
		(d.kind === "file" ? 5 : 2.5) * s.nodeSize +
		Math.sqrt(ties(d)) * 1.5 * s.nodeSize;
	const colorOf = (d: Node) => colorOfDot(d, s.groups);
	// Drawing goes on while something is lit or fading, then the canvas rests.
	const wake = () => graph.autoPauseRedraw(false);
	const under = (x: number, y: number): Node | undefined =>
		dotAt(nodes, graph.screen2GraphCoords(x, y), radius, 4 / graph.zoom());

	const graph = new ForceGraph<Node, Link>(box)
		.backgroundColor("transparent")
		.minZoom(0.05)
		.maxZoom(12)
		.nodeLabel(() => "")
		.showPointerCursor((d) => !!d)
		.d3VelocityDecay(0.35)
		.warmupTicks(60)
		.onRenderFramePre(() => {
			const goal = hot() === undefined ? 0 : 1;
			dim += (goal - dim) * 0.18;
			if (Math.abs(goal - dim) < 0.01) {
				dim = goal;
				if (!goal) graph.autoPauseRedraw(true);
			}
		})
		.nodeCanvasObject((d, ctx) => {
			const on = lit()?.has(d.id) ?? false;
			paintDot(ctx, d, radius(d), colorOf(d), {
				alpha: on ? 1 : 1 - dim * (1 - FADED),
				hot: d.id === hot(),
			});
		})
		// Over everything: the lit names, else the most linked ones first (`nodes` is in that order).
		.onRenderFramePost((ctx, scale) => {
			const lights = lit();
			const shown = lights ? nodes.filter((d) => lights.has(d.id)) : nodes;
			const id = hot();
			paintNames(
				ctx,
				shown
					.toSorted((a, b) => Number(b.id === id) - Number(a.id === id))
					.slice(0, (graph.width() * graph.height()) / ROOM)
					.filter((d) => lights || radius(d) * scale > s.textFade)
					.map((d) => ({
						d,
						r: radius(d),
						strong: d.id === id || d.kind === "file",
					})),
				scale,
				{ ink, back },
			);
		})
		.nodePointerAreaPaint(pickByPlace(under))
		.linkCurvature(0.12)
		.linkColor((l) => {
			const id = hot();
			const on =
				id !== undefined && [l.source, l.target].map(idOf).includes(id);
			return lineColor(l.source as Node, s.groups, on, dim);
		})
		.onNodeHover((d) => {
			over = d?.id;
			wake();
		})
		.onNodeClick((d) => {
			picked = d.id;
			wake();
			onPick(d);
		})
		.onBackgroundClick(() => {
			picked = undefined;
			wake();
			onPick(null);
		});

	const apply = (next: Settings) => {
		const moved = FORCES.some((k) => next[k] !== s[k]);
		s = next;
		graph
			.linkWidth(
				(l) => s.linkWidth * ((l.source as Node).kind === "file" ? 0.7 : 1.3),
			)
			.linkDirectionalArrowLength(s.arrows ? 4 : 0)
			.linkDirectionalArrowRelPos(1);
		setForces(graph, s, nodes, ties);
		if (moved) graph.d3ReheatSimulation();
	};
	const { fit, stop } = makeFit(box, graph);
	return {
		graph,
		apply,
		fit,
		stop: () => {
			stop();
			graph._destructor();
		},
		unpick: () => {
			picked = undefined;
			wake();
		},
		show: (data: { nodes: Node[]; links: Link[] }) => {
			near = neighbours(data.links);
			nodes = data.nodes.toSorted((a, b) => ties(b) - ties(a));
			graph.graphData({ nodes, links: data.links });
			apply(s);
			fit();
		},
	};
}

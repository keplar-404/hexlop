// What pulls and pushes the dots.
import type ForceGraph from "force-graph";
import type { Link, Node, Settings } from "./graph-filter";

// The settings that move dots: a change of one starts the movement again.
export const FORCES = ["center", "repel", "linkForce", "linkDistance"] as const;

export function setForces(
	graph: ForceGraph<Node, Link>,
	s: Settings,
	nodes: Node[],
	ties: (d: Node) => number,
) {
	// Everything pulls gently to the middle, so lone dots don't drift away.
	const gravity = (alpha: number) => {
		for (const d of nodes as (Node & { vx: number; vy: number })[]) {
			d.vx -= (d.x ?? 0) * s.center * alpha;
			d.vy -= (d.y ?? 0) * s.center * alpha;
		}
	};
	graph.d3Force("center", null).d3Force("gravity", gravity);
	// Dots with many links push harder, so groups get room.
	graph
		.d3Force("charge")
		?.strength((d: Node) => -s.repel * (1 + Math.sqrt(ties(d)) / 2))
		.distanceMax(700);
	// A fact holds two dots together; a mention only keeps a thing near its file.
	graph
		.d3Force("link")
		?.distance(s.linkDistance)
		.strength(
			(l: Link) =>
				s.linkForce * ((l.source as Node).kind === "file" ? 0.12 : 0.6),
		);
}

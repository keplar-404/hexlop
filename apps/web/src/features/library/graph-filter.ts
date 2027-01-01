// Which dots and lines are on screen, from the settings. No drawing here.
import type { Graph } from "./data";

export type Settings = {
	search: string;
	/** Kinds switched off in the legend. */
	hidden: string[];
	orphans: boolean;
	groups: { text: string; color: string }[];
	arrows: boolean;
	textFade: number;
	nodeSize: number;
	linkWidth: number;
	center: number;
	repel: number;
	linkForce: number;
	linkDistance: number;
};
export const DEFAULTS: Settings = {
	search: "",
	hidden: [],
	orphans: true,
	groups: [],
	arrows: false,
	textFade: 2.5,
	nodeSize: 1,
	linkWidth: 1,
	center: 0.05,
	repel: 90,
	linkForce: 0.6,
	linkDistance: 45,
};

export type Node = Graph["dots"][number] & {
	x?: number;
	y?: number;
	// When it came: a file's own time, or that of the first file that names it.
	born: number;
};
export type Link = {
	source: string | Node;
	target: string | Node;
	label: string;
	fileId: string;
	n: number;
};

export function toGraph({ dots, lines }: Graph) {
	const born = new Map<string, number>();
	for (const d of dots)
		if ("at" in d && d.at) born.set(d.id, new Date(String(d.at)).getTime());
	for (const l of lines) {
		const at = born.get(`file:${l.fileId}`) ?? 0;
		for (const id of [l.from, l.to])
			if (!id.startsWith("file:"))
				born.set(id, Math.min(born.get(id) ?? Infinity, at));
	}
	return {
		nodes: dots.map((d): Node => ({ ...d, born: born.get(d.id) ?? 0 })),
		links: lines.map(
			({ from, to, ...l }): Link => ({ ...l, source: from, target: to }),
		),
	};
}

export const idOf = (end: string | Node) =>
	typeof end === "string" ? end : end.id;

// `until`: the time-lapse shows only what had come by then.
export function visible(
	all: { nodes: Node[]; links: Link[] },
	s: Pick<Settings, "search" | "hidden" | "orphans">,
	until = Infinity,
) {
	const q = s.search.trim().toLowerCase();
	const here = new Set(
		all.nodes
			.filter((d) => d.born <= until && !s.hidden.includes(d.kind))
			.map((d) => d.id),
	);
	let links = all.links.filter(
		(l) => here.has(idOf(l.source)) && here.has(idOf(l.target)),
	);
	let nodes = all.nodes.filter((d) => here.has(d.id));
	if (q) {
		// What matches, and what it touches.
		const hit = new Set(
			nodes.filter((d) => d.name.toLowerCase().includes(q)).map((d) => d.id),
		);
		links = links.filter(
			(l) => hit.has(idOf(l.source)) || hit.has(idOf(l.target)),
		);
		const near = new Set([
			...hit,
			...links.flatMap((l) => [idOf(l.source), idOf(l.target)]),
		]);
		nodes = nodes.filter((d) => near.has(d.id));
	}
	if (!s.orphans) {
		const tied = new Set(
			links.flatMap((l) => [idOf(l.source), idOf(l.target)]),
		);
		nodes = nodes.filter((d) => tied.has(d.id));
	}
	return { nodes, links };
}

export function neighbours(links: Link[]) {
	const near = new Map<string, Set<string>>();
	const add = (a: string, b: string) =>
		near.set(a, (near.get(a) ?? new Set([a])).add(b));
	for (const l of links) {
		add(idOf(l.source), idOf(l.target));
		add(idOf(l.target), idOf(l.source));
	}
	return near;
}

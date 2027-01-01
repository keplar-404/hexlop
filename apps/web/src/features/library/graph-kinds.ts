// The colors of the graph: one for each kind of dot, with the word people read in the legend.
export const KINDS: Record<string, { color: string; label: string }> = {
	file: { color: "#f97316", label: "Files" },
	person: { color: "#60a5fa", label: "People" },
	company: { color: "#34d399", label: "Companies" },
	place: { color: "#fbbf24", label: "Places" },
	product: { color: "#c084fc", label: "Products" },
	event: { color: "#fb7185", label: "Events" },
	document: { color: "#22d3ee", label: "Documents" },
	topic: { color: "#a1a1aa", label: "Topics" },
};
export const colorOfKind = (kind: string) => (KINDS[kind] ?? KINDS.topic).color;
// A group the user made (names with a word) wins over the kind.
export const colorOfDot = (
	d: { name: string; kind: string },
	groups: { text: string; color: string }[],
) =>
	groups.find(
		(g) => g.text && d.name.toLowerCase().includes(g.text.toLowerCase()),
	)?.color ?? colorOfKind(d.kind);

export function withAlpha(color: string, alpha: number) {
	const hex = /^#(..)(..)(..)$/.exec(color);
	return hex
		? `rgba(${hex
				.slice(1)
				.map((h) => Number.parseInt(h, 16))
				.join(",")},${alpha})`
		: color;
}

// A fact is a clear line in the color of who it is about; "this file mentions it" is only a hint.
export function lineColor(
	from: { name: string; kind: string },
	groups: { text: string; color: string }[],
	on: boolean,
	dim: number,
) {
	const rest = from.kind === "file" ? 0.1 : 0.38;
	return withAlpha(
		colorOfDot(from, groups),
		on ? rest + (0.85 - rest) * dim : rest * (1 - dim * 0.85),
	);
}

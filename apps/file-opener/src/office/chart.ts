// A chart's own numbers, exact, where a picture of it would only be read by eye.
import { toTable } from "../table";
import { walk } from "../walk";

const MAX_POINTS = 5000;

export function chart(xml: string) {
	let title = "";
	const names: string[] = [];
	const labels: string[] = [];
	const rows: string[][] = [];
	let place = "";
	let at = 0;
	let inTitle = false;
	let value = "";
	walk(xml, {
		open(tag, a) {
			if (tag === "c:title") inTitle = true;
			if (tag === "c:ser") names.push("");
			if (/^c:(tx|cat|val|xVal|yVal)$/.test(tag)) place = tag;
			if (tag === "c:pt") at = Number(a.idx) || 0;
			if (tag === "c:v") value = "";
		},
		text(said) {
			if (inTitle && !names.length) title += said.trim();
			value += said;
		},
		close(tag) {
			if (tag === "c:title") inTitle = false;
			if (tag !== "c:v" || !names.length || at >= MAX_POINTS) return;
			const series = names.length - 1;
			if (place === "c:tx") names[series] = value;
			else if (place === "c:cat" || place === "c:xVal") labels[at] = value;
			else {
				rows[at] ??= [];
				rows[at][series] = value;
			}
		},
	});
	const size = Math.max(labels.length, rows.length);
	if (!size) return "";
	const line = (y: number) => [
		labels[y] ?? "",
		...names.map((_, x) => rows[y]?.[x] ?? ""),
	];
	return toTable([
		[title, ...names],
		...Array.from({ length: size }, (_, y) => line(y)),
	]);
}

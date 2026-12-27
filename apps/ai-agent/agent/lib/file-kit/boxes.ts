import { z } from "zod";

const MAX_PER_PAGE = 25;

const Found = z.object({
	assets: z.array(z.object({ label: z.string(), box_2d: z.array(z.number()) })),
});

export type Box = [top: number, left: number, bottom: number, right: number];

// What the vision model answered, checked: it can invent, swap or stretch a box past the page.
export function boxesOf(text: string): { label: string; box: Box }[] {
	const json = /\{[\s\S]*\}/.exec(text)?.[0];
	let found: z.infer<typeof Found>;
	try {
		found = Found.parse(JSON.parse(json ?? ""));
	} catch {
		return [];
	}
	return found.assets.slice(0, MAX_PER_PAGE).flatMap(({ label, box_2d: b }) => {
		if (b.length !== 4 || !b.every(Number.isFinite)) return [];
		const [y1 = 0, x1 = 0, y2 = 0, x2 = 0] = b.map((n) =>
			Math.round(Math.min(1000, Math.max(0, n))),
		);
		const box: Box = [
			Math.min(y1, y2),
			Math.min(x1, x2),
			Math.max(y1, y2),
			Math.max(x1, x2),
		];
		// Under half a percent of the page: a line, not an asset.
		if (box[2] - box[0] < 5 || box[3] - box[1] < 5) return [];
		return [{ label: label.trim().slice(0, 60) || "asset", box }];
	});
}

import type { Node } from "./graph-filter";

type Spot = { x: number; y: number };

// The closest dot whose edge is at most `slack` away from the spot.
export function dotAt<D extends Partial<Spot>>(
	dots: D[],
	at: Spot,
	radius: (d: D) => number,
	slack: number,
) {
	let best: D | undefined;
	let least = slack;
	for (const d of dots) {
		const gap = Math.hypot((d.x ?? 0) - at.x, (d.y ?? 0) - at.y) - radius(d);
		if (gap <= least) [best, least] = [d, gap];
	}
	return best;
}

// The library gives each dot a color on a hidden canvas and reads it back to know what the mouse is on.
// Brave and other private browsers change the colors a page reads, so no dot was ever found there. Here
// the hidden canvas answers from the dots' places instead: pointing, clicking and dragging all use it.
export function pickByPlace(under: (x: number, y: number) => Node | undefined) {
	const colors = new WeakMap<Node, string>();
	return (d: Node, color: string, hidden: CanvasRenderingContext2D) => {
		colors.set(d, color);
		hidden.getImageData = (x: number, y: number) => {
			const dot = under(x / devicePixelRatio, y / devicePixelRatio);
			const n = Number.parseInt((dot && colors.get(dot))?.slice(1) ?? "0", 16);
			const rgba = [n >> 16, (n >> 8) & 255, n & 255, 255];
			return new ImageData(new Uint8ClampedArray(rgba), 1, 1);
		};
	};
}

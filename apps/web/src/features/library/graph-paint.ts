// Draws one dot, and the names over all dots.
import type { Node } from "./graph-filter";
import { withAlpha } from "./graph-kinds";

type Ctx = CanvasRenderingContext2D;

// A dot with a soft light around it; a file is a rounded square, so sources stand out.
export function paintDot(
	ctx: Ctx,
	d: Node,
	r: number,
	color: string,
	{ alpha, hot }: { alpha: number; hot: boolean },
) {
	const [x, y] = [d.x ?? 0, d.y ?? 0];
	ctx.globalAlpha = alpha;
	const glow = r * (hot ? 4 : 2.6);
	const light = ctx.createRadialGradient(x, y, r * 0.6, x, y, glow);
	light.addColorStop(0, withAlpha(color, hot ? 0.55 : 0.28));
	light.addColorStop(1, withAlpha(color, 0));
	ctx.fillStyle = light;
	ctx.fillRect(x - glow, y - glow, glow * 2, glow * 2);
	ctx.beginPath();
	if (d.kind === "file") ctx.roundRect(x - r, y - r, r * 2, r * 2, r * 0.45);
	else ctx.arc(x, y, r, 0, 2 * Math.PI);
	ctx.fillStyle = color;
	ctx.fill();
	ctx.globalAlpha = 1;
}

const short = (name: string) =>
	name.length > 28 ? `${name.slice(0, 27)}…` : name;

// Names in the order given (the most important first): one that would cover another is left out, so
// they can always be read. Coming closer makes room for more.
export function paintNames(
	ctx: Ctx,
	names: { d: Node; r: number; strong: boolean }[],
	scale: number,
	{ ink, back }: { ink: string; back: string },
) {
	const taken: [number, number, number, number][] = [];
	ctx.textAlign = "center";
	ctx.textBaseline = "top";
	ctx.lineJoin = "round";
	for (const { d, r, strong } of names) {
		const size = (strong ? 13 : 11.5) / scale;
		ctx.font = `${strong ? 600 : 500} ${size}px Inter, system-ui, sans-serif`;
		const text = short(d.name);
		const half = ctx.measureText(text).width / 2 + 3 / scale;
		const [x, y] = [d.x ?? 0, (d.y ?? 0) + r + 3 / scale];
		const box = [x - half, y, x + half, y + size * 1.25] as const;
		if (
			taken.some(
				(t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1],
			)
		)
			continue;
		taken.push([...box]);
		ctx.strokeStyle = back;
		ctx.lineWidth = 3.5 / scale;
		ctx.strokeText(text, x, y);
		ctx.fillStyle = strong ? ink : withAlpha(ink, 0.8);
		ctx.fillText(text, x, y);
	}
}

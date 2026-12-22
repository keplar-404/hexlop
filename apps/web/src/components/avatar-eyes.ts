// Asleep: paint with and without visible eyes (eyes in the body color); the pixels that differ
// are the eyes, so draw a short closed line at the bottom of each, like the flat still.
export function closeEyesOn(open: HTMLCanvasElement, shut: HTMLCanvasElement) {
	const w = open.width;
	const h = open.height;
	const ctx = shut.getContext("2d");
	const a = open.getContext("2d")?.getImageData(0, 0, w, h).data;
	const b = ctx?.getImageData(0, 0, w, h).data;
	if (!ctx || !a || !b || shut.width !== w || shut.height !== h) return;
	const pts: [number, number][] = [];
	for (let i = 0; i < a.length; i += 4) {
		const d =
			Math.abs(a[i] - b[i]) +
			Math.abs(a[i + 1] - b[i + 1]) +
			Math.abs(a[i + 2] - b[i + 2]);
		if (d > 90) pts.push([(i / 4) % w, Math.floor(i / 4 / w)]);
	}
	if (pts.length < 4) return;
	const mid =
		(Math.min(...pts.map((p) => p[0])) + Math.max(...pts.map((p) => p[0]))) / 2;
	for (const side of [
		pts.filter((p) => p[0] < mid),
		pts.filter((p) => p[0] >= mid),
	]) {
		if (!side.length) continue;
		const xs = side.map((p) => p[0]);
		const ys = side.map((p) => p[1]);
		const x0 = Math.min(...xs);
		const y0 = Math.min(...ys);
		const ew = Math.max(...xs) - x0 + 1;
		const eh = Math.max(...ys) - y0 + 1;
		const lh = Math.max(2, eh * 0.24);
		// Cover the eye's socket with the fur just above it, then draw the closed line.
		const px = ctx.getImageData(
			Math.round(x0 + ew / 2),
			Math.max(0, y0 - 3),
			1,
			1,
		).data;
		ctx.fillStyle = `rgb(${px[0]} ${px[1]} ${px[2]})`;
		ctx.beginPath();
		ctx.ellipse(
			x0 + ew / 2,
			y0 + eh / 2,
			ew / 2 + 2,
			eh / 2 + 2,
			0,
			0,
			Math.PI * 2,
		);
		ctx.fill();
		ctx.fillStyle = "#151515";
		ctx.beginPath();
		ctx.roundRect(x0, y0 + eh * 0.62, ew, lh, lh / 2);
		ctx.fill();
	}
}

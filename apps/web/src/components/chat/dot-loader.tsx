"use client";
// LED-style loader: a grid of square dots, each lit at one of a few levels, with "/" streaks
// of light drifting left to right and rows that break up like a page seen through the matrix.
import { useEffect, useRef } from "react";

const CELL = 7; // px between dots
const DOT = 2.5; // px square
const LEVELS = [0.1, 0.24, 0.45, 0.8];
const SLANT = 0.45; // "/" lean: x shift per px of height
const FPS = 24;

// Stable pseudo-random 0..1 per integer pair.
const hash = (a: number, b: number) => {
	const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
	return s - Math.floor(s);
};
// A soft streak, 0..1, repeating every `period` px of u.
const streak = (u: number, period: number, width: number) => {
	const d = (((u % period) + period) % period) - period / 2;
	return Math.exp(-(d * d) / (width * width));
};

export function DotLoader({ className }: { className?: string }) {
	const ref = useRef<HTMLCanvasElement>(null);
	useEffect(() => {
		const canvas = ref.current;
		const ctx = canvas?.getContext("2d");
		if (!canvas || !ctx) return;
		const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
		let w = 0;
		let h = 0;
		const size = () => {
			const dpr = devicePixelRatio || 1;
			w = canvas.clientWidth;
			h = canvas.clientHeight;
			canvas.width = Math.round(w * dpr);
			canvas.height = Math.round(h * dpr);
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		};
		const ro = new ResizeObserver(size);
		ro.observe(canvas);
		size();
		const color = getComputedStyle(canvas).color;
		let raf = 0;
		let last = 0;
		const draw = (now: number) => {
			raf = still ? 0 : requestAnimationFrame(draw);
			if (now - last < 1000 / FPS) return;
			last = now;
			const t = now / 1000;
			const tick = Math.floor(t * 6);
			ctx.clearRect(0, 0, w, h);
			ctx.fillStyle = color;
			const cols = Math.ceil(w / CELL);
			const rows = Math.ceil(h / CELL);
			const ox = (w - (cols - 1) * CELL - DOT) / 2;
			const oy = (h - (rows - 1) * CELL - DOT) / 2;
			for (let r = 0; r < rows; r++) {
				// Rows come in runs that are lit or not, like lines of text.
				const line = hash(Math.floor(r / 2), 7) > 0.35 ? 1 : 0.45;
				for (let c = 0; c < cols; c++) {
					const x = ox + c * CELL;
					const y = oy + r * CELL;
					const u = x + y * SLANT;
					const light =
						Math.max(
							streak(u - t * 70, 260, 46),
							0.7 * streak(u - t * 110 + 90, 170, 22),
						) * line;
					// Per-dot noise, changing a few times a second, breaks the streak into pixels.
					const n = (hash(c, r + tick * 31) - 0.5) * 0.5;
					const v = Math.min(0.999, Math.max(0, light + n));
					ctx.globalAlpha = LEVELS[Math.floor(v * LEVELS.length)];
					ctx.fillRect(x, y, DOT, DOT);
				}
			}
		};
		raf = requestAnimationFrame(draw);
		return () => {
			cancelAnimationFrame(raf);
			ro.disconnect();
		};
	}, []);
	return (
		<canvas
			ref={ref}
			aria-hidden
			className={className ?? "absolute inset-0 size-full text-foreground"}
		/>
	);
}

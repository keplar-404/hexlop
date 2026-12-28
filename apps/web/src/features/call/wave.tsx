"use client";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import type { Call } from "./store";

const BAR = 3; // px wide
const STEP = 7; // px from bar to bar

// The live sound: your voice in the text color, the agent's in orange. Loudest in the middle.
export function CallWave({
	call: { sound, state },
	className,
}: {
	call: Call;
	className?: string;
}) {
	const ref = useRef<HTMLCanvasElement>(null);
	const theirs = state === "speaking";
	useEffect(() => {
		const canvas = ref.current;
		const ctx = canvas?.getContext("2d");
		if (!canvas || !ctx) return;
		const dpr = devicePixelRatio || 1;
		const w = canvas.clientWidth;
		const h = canvas.clientHeight;
		canvas.width = Math.round(w * dpr);
		canvas.height = Math.round(h * dpr);
		ctx.scale(dpr, dpr);
		ctx.fillStyle = getComputedStyle(canvas).color;
		const node = theirs ? sound?.agent : sound?.me;
		const levels = new Uint8Array(node?.frequencyBinCount ?? 0);
		const bars = Math.floor(w / STEP);
		const middle = (bars - 1) / 2;
		let raf = 0;
		const draw = () => {
			raf = node ? requestAnimationFrame(draw) : 0;
			node?.getByteFrequencyData(levels);
			ctx.clearRect(0, 0, w, h);
			for (let i = 0; i < bars; i++) {
				const out = Math.abs(i - middle) / middle;
				// Speech is in the lower half of what is measured.
				const level = (levels[1 + Math.floor(out * 28)] ?? 0) / 255;
				const tall = Math.max(BAR, level * h * (1 - out * 0.5));
				ctx.globalAlpha = 0.3 + level * 0.7;
				ctx.beginPath();
				ctx.roundRect(
					i * STEP + (w - bars * STEP + STEP - BAR) / 2,
					(h - tall) / 2,
					BAR,
					tall,
					BAR / 2,
				);
				ctx.fill();
			}
		};
		draw();
		return () => cancelAnimationFrame(raf);
	}, [sound, theirs]);
	return (
		<canvas
			ref={ref}
			aria-hidden
			className={cn(theirs ? "text-primary" : "text-foreground", className)}
		/>
	);
}

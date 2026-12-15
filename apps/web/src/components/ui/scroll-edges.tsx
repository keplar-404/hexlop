"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { type RefObject, useEffect, useState } from "react";
import { cn } from "@/lib/utils";

// Fading arrow buttons on the ends of a sideways-scrolling row, shown only where items are hidden
// (same look as the right panel's tab strip). The row's parent must be `relative`.
// `fade`: the gradient's start color, i.e. the surface behind the row (e.g. "from-popover").
export function ScrollEdges({
	target,
	fade,
}: {
	target: RefObject<HTMLElement | null>;
	fade: string;
}) {
	const [edge, setEdge] = useState({ l: false, r: false });
	useEffect(() => {
		const el = target.current;
		if (!el) return;
		const measure = () => {
			const e = {
				l: el.scrollLeft > 1,
				r: el.scrollLeft + el.clientWidth < el.scrollWidth - 2,
			};
			setEdge((p) => (p.l === e.l && p.r === e.r ? p : e));
		};
		measure();
		const ro = new ResizeObserver(measure);
		ro.observe(el);
		el.addEventListener("scroll", measure, { passive: true });
		return () => {
			ro.disconnect();
			el.removeEventListener("scroll", measure);
		};
	}, [target]);
	const slide = (dir: number) =>
		target.current?.scrollBy({ left: dir * 160, behavior: "smooth" });
	const base =
		"absolute inset-y-0 z-10 flex w-12 items-center from-45% to-transparent text-muted-foreground transition-colors hover:text-foreground";
	return (
		<>
			{edge.l && (
				<button
					type="button"
					aria-label="Scroll left"
					onClick={() => slide(-1)}
					className={cn(base, "left-0 bg-linear-to-r pl-1.5", fade)}
				>
					<ChevronLeftIcon className="size-4" />
				</button>
			)}
			{edge.r && (
				<button
					type="button"
					aria-label="Scroll right"
					onClick={() => slide(1)}
					className={cn(base, "right-0 justify-end bg-linear-to-l pr-1.5", fade)}
				>
					<ChevronRightIcon className="size-4" />
				</button>
			)}
		</>
	);
}

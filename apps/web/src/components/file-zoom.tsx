"use client";

import { MinusIcon, PlusIcon } from "lucide-react";
import { type RefObject, useLayoutEffect, useRef } from "react";
import { Button } from "@/components/ui/button";

// 1 = fits the panel. An object, so pressing "fit" again counts even when the level is already 1.
export type Zoom = { level: number };
export const FIT: Zoom = { level: 1 };
const LEVELS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];

export function ZoomButtons({
	zoom: { level },
	onZoom,
}: {
	zoom: Zoom;
	onZoom: (zoom: Zoom) => void;
}) {
	const smaller = LEVELS.findLast((l) => l < level);
	const bigger = LEVELS.find((l) => l > level);
	return (
		<>
			<Button
				size="icon-sm"
				variant="ghost"
				className="cursor-pointer"
				aria-label="Zoom out"
				title="Zoom out"
				disabled={!smaller}
				onClick={() => smaller && onZoom({ level: smaller })}
			>
				<MinusIcon />
			</Button>
			<Button
				size="sm"
				variant="ghost"
				className="w-12 cursor-pointer text-xs tabular-nums"
				title="Fit to width"
				onClick={() => onZoom({ ...FIT })}
			>
				{level * 100}%
			</Button>
			<Button
				size="icon-sm"
				variant="ghost"
				className="cursor-pointer"
				aria-label="Zoom in"
				title="Zoom in"
				disabled={!bigger}
				onClick={() => bigger && onZoom({ level: bigger })}
			>
				<PlusIcon />
			</Button>
		</>
	);
}

// Zooming on page 100 stays on page 100.
export function useKeepPlace(
	box: RefObject<HTMLElement | null>,
	level: number,
) {
	const last = useRef(level);
	useLayoutEffect(() => {
		const el = box.current;
		const by = level / last.current;
		last.current = level;
		if (!el || by === 1) return;
		el.scrollTop *= by;
		el.scrollLeft *= by;
	}, [box, level]);
}

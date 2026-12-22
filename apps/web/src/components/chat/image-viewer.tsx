"use client";

import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { link } from "./file-links";
import type { Shot } from "./image-card";

// Full view of one message's images: arrows, ←/→ keys, touch swipe and trackpad swipe.
export function ImageViewer({
	group,
	start,
	onClose,
}: {
	group: Shot[];
	start: number;
	onClose: () => void;
}) {
	const [i, setI] = useState(start);
	const [url, setUrl] = useState<string | null>(null);
	const shot = group[i];
	const many = group.length > 1;
	const go = (d: number) =>
		setI((n) => Math.min(group.length - 1, Math.max(0, n + d)));
	useEffect(() => {
		let live = true;
		void link(shot.key, true).then((u) => live && setUrl(u));
		return () => {
			live = false;
		};
	}, [shot.key]);
	// On the window: focus can sit anywhere while the viewer is open.
	useEffect(() => {
		if (!many) return;
		// One trackpad swipe = one step: sum sideways wheel, then pause briefly.
		let dx = 0;
		let until = 0;
		const key = (e: KeyboardEvent) => {
			if (e.key === "ArrowLeft") go(-1);
			if (e.key === "ArrowRight") go(1);
		};
		const wheel = (e: WheelEvent) => {
			if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Date.now() < until)
				return;
			dx += e.deltaX;
			if (Math.abs(dx) > 60) {
				go(dx > 0 ? 1 : -1);
				dx = 0;
				until = Date.now() + 450;
			}
		};
		// Capture: the dialog stops arrow keys before they bubble.
		window.addEventListener("keydown", key, true);
		window.addEventListener("wheel", wheel);
		return () => {
			window.removeEventListener("keydown", key, true);
			window.removeEventListener("wheel", wheel);
		};
	});
	const down = useRef<number | null>(null);
	return (
		<Dialog open onOpenChange={(o) => !o && onClose()}>
			<DialogContent
				className="w-auto max-w-[92vw] touch-pan-y bg-transparent p-0 ring-0 duration-200 sm:max-w-[92vw]"
				onPointerDown={(e) => {
					down.current = e.clientX;
				}}
				onPointerUp={(e) => {
					const dx = down.current === null ? 0 : e.clientX - down.current;
					down.current = null;
					if (many && Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
				}}
			>
				<DialogTitle className="sr-only">{shot.name}</DialogTitle>
				{url && (
					// biome-ignore lint/performance/noImgElement: a signed R2 link, not a static asset
					<img
						key={shot.key}
						src={url}
						alt={shot.name}
						draggable={false}
						className="max-h-[88vh] max-w-[92vw] animate-in rounded-xl object-contain shadow-2xl fade-in-0 select-none"
					/>
				)}
				{many && (
					<span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-2 py-0.5 text-xs text-white tabular-nums">
						{i + 1} / {group.length}
					</span>
				)}
			</DialogContent>
		</Dialog>
	);
}

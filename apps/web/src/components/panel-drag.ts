import { useEffect, useRef, useState } from "react";
import type { usePanelRef } from "react-resizable-panels";

// Dragging the right panel's handle: `dragging` turns the width animation off,
// and every pointerup keeps the panel's settled width.
export function usePanelDrag(
	panel: ReturnType<typeof usePanelRef>,
	setWidth: (w: number) => void,
) {
	// No width animation while dragging the handle: it would lag behind the pointer.
	const [dragging, setDragging] = useState(false);
	// A ref too: the panel library may keep an older onResize that sees stale state.
	const draggingRef = useRef(false);
	useEffect(() => {
		draggingRef.current = dragging;
		if (!dragging) return;
		const up = () => setDragging(false);
		window.addEventListener("pointerup", up);
		return () => window.removeEventListener("pointerup", up);
	}, [dragging]);
	// The handle can miss a drag's pointerdown, leaving `width` stale (content wider than the panel).
	// Every pointerup reads the panel's settled size, so the kept width always matches it.
	useEffect(() => {
		const up = () => {
			const s = panel.current?.getSize().asPercentage ?? 0;
			if (s > 0) setWidth(s);
		};
		window.addEventListener("pointerup", up);
		return () => window.removeEventListener("pointerup", up);
	}, [panel, setWidth]);
	const start = () => {
		draggingRef.current = true;
		setDragging(true);
	};
	return { dragging, draggingRef, start };
}

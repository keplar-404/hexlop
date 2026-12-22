import { useEffect, useState, useSyncExternalStore } from "react";

// One listener for every face: is the cursor outside this window?
let cursorAway = true;
const awayListeners = new Set<() => void>();
if (typeof window !== "undefined") {
	const set = (v: boolean) => {
		if (cursorAway === v) return;
		cursorAway = v;
		for (const f of awayListeners) f();
	};
	document.addEventListener("pointermove", () => set(false), { passive: true });
	document.documentElement.addEventListener("pointerleave", () => set(true));
	window.addEventListener("blur", () => set(true));
}
export const useCursorAway = () =>
	useSyncExternalStore(
		(f) => {
			awayListeners.add(f);
			return () => awayListeners.delete(f);
		},
		() => cursorAway,
		() => true,
	);

// A click makes a face happy for a moment: spread the handlers on a wrapper.
export function usePetted() {
	const [petted, setPetted] = useState(false);
	useEffect(() => {
		if (!petted) return;
		const t = setTimeout(() => setPetted(false), 2000);
		return () => clearTimeout(t);
	}, [petted]);
	return [petted, { onPointerDown: () => setPetted(true) }] as const;
}

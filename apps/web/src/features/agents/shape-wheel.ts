import { useEffect, useRef } from "react";

// The shape wheel: scrolls sideways, and the shape that stops in the middle is the pick.
export function useShapeWheel(onPick: (id: string) => void) {
	const wheel = useRef<HTMLFieldSetElement>(null);
	const pick = useRef(onPick);
	pick.current = onPick;
	useEffect(() => {
		const el = wheel.current;
		if (!el) return;
		// Only the user's own scrolling picks; our centering (on open, on resize) never does.
		let touched = false;
		const touch = () => {
			touched = true;
		};
		const recenter = () => {
			const on = el.querySelector<HTMLElement>("[aria-pressed=true]");
			if (on && !touched) center(el, on, "instant");
		};
		// Also on resize: the dialog can still be settling its width on open.
		recenter();
		const seen = new ResizeObserver(recenter);
		seen.observe(el);
		const USER = ["wheel", "pointerdown", "touchstart", "keydown"] as const;
		for (const t of USER) el.addEventListener(t, touch, { passive: true });
		// When scrolling stops, the shape nearest the middle is the pick.
		const onEnd = () => {
			if (!touched) return;
			const mid = el.scrollLeft + el.clientWidth / 2;
			let best: HTMLElement | undefined;
			for (const c of el.children as HTMLCollectionOf<HTMLElement>) {
				if (
					!best ||
					Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid) <
						Math.abs(best.offsetLeft + best.offsetWidth / 2 - mid)
				)
					best = c;
			}
			const shape = best?.dataset.shape;
			if (shape && best?.getAttribute("aria-pressed") !== "true")
				pick.current(shape);
		};
		el.addEventListener("scrollend", onEnd);
		// A plain mouse wheel scrolls up/down: turn it sideways for the wheel.
		const onWheel = (e: WheelEvent) => {
			if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
			e.preventDefault();
			el.scrollBy({ left: e.deltaY, behavior: "smooth" });
		};
		el.addEventListener("wheel", onWheel, { passive: false });
		return () => {
			el.removeEventListener("wheel", onWheel);
			seen.disconnect();
			for (const t of USER) el.removeEventListener(t, touch);
			el.removeEventListener("scrollend", onEnd);
		};
	}, []);
	return wheel;
}

// Scrolls only the wheel: scrollIntoView would also scroll the dialog and the step track.
export function center(
	wheel: HTMLElement,
	item: HTMLElement,
	behavior: ScrollBehavior,
) {
	wheel.scrollTo({
		left: item.offsetLeft - (wheel.clientWidth - item.offsetWidth) / 2,
		behavior,
	});
}

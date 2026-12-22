import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Row } from "./prompt-sources";

// The @ menu's keys and highlight: arrows move, Enter/Tab runs, the highlight glides to the row.
export function useMenuNav({
	rows,
	nav,
	reset,
	onEnd,
}: {
	rows: Row[];
	nav: React.RefObject<(e: React.KeyboardEvent) => boolean>;
	reset: string;
	onEnd: () => void;
}) {
	const refs = useRef<(HTMLButtonElement | null)[]>([]);
	const list = useRef<HTMLDivElement>(null);
	const glide = useRef<HTMLSpanElement>(null);
	const [active, setActive] = useState(0);
	const hovered = useRef<number>(undefined);
	const glideTo = (el?: HTMLElement | null) => {
		const g = glide.current;
		if (!g) return;
		g.style.opacity = el ? "1" : "0";
		if (el) {
			g.style.height = `${el.offsetHeight}px`;
			g.style.transform = `translateY(${el.offsetTop}px)`;
		}
	};
	// biome-ignore lint/correctness/useExhaustiveDependencies: back to the first row when the list changes
	useEffect(() => setActive(0), [reset]);
	useLayoutEffect(() => {
		nav.current = (e) => {
			const mouse = list.current?.dataset.input === "mouse";
			const at = mouse ? (hovered.current ?? active) : active;
			if (e.key === "ArrowDown" || e.key === "ArrowUp") {
				delete list.current?.dataset.input;
				hovered.current = undefined;
				setActive(
					(at + (e.key === "ArrowDown" ? 1 : rows.length - 1)) % rows.length,
				);
				return true;
			}
			if ((e.key === "Enter" && !e.shiftKey) || e.key === "Tab") {
				rows[at]?.run();
				return true;
			}
			return false;
		};
	});

	// biome-ignore lint/correctness/useExhaustiveDependencies: re-place when the rows change (apps load in)
	useLayoutEffect(() => {
		const el = refs.current[active];
		(active === 0 ? el?.parentElement : el)?.scrollIntoView({
			block: "nearest",
		});
		if (list.current?.dataset.input !== "mouse") glideTo(el);
	}, [active, rows.length]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: onEnd is new each render
	useEffect(() => {
		if (active >= rows.length - 3 && rows.length > 0) onEnd();
	}, [active, rows.length]);
	return { refs, list, glide, active, hovered, glideTo };
}

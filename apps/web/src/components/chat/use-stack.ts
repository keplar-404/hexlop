import { useLayoutEffect, useRef, useState } from "react";
import { drop, leave, lift, morph, still } from "./stack-motion";

// The approval stack's order and moves: bring forward, not now, fold and open.
export function useStack(keys: string[]) {
	const [order, setOrder] = useState<string[]>([]);
	const [fanned, setFanned] = useState(false);
	const [folded, setFolded] = useState(false);
	const cards = useRef(new Map<string, HTMLElement>());
	const pill = useRef<HTMLButtonElement>(null);
	const moving = useRef(false);
	const flipped = useRef<{ was: string; depth: number; focus: boolean }>(null);
	const from = useRef<DOMRect>(null);
	// The user's order wins; new items join at the back, answered ones drop out.
	const sorted = [
		...order.filter((k) => keys.includes(k)),
		...keys.filter((k) => !order.includes(k)),
	];
	const front = sorted[0] ?? "";
	const cardOf = (k: string) => cards.current.get(k);

	// biome-ignore lint/correctness/useExhaustiveDependencies: plays once per new front card
	useLayoutEffect(() => {
		const f = flipped.current;
		const now = cardOf(front);
		flipped.current = null;
		if (!f || !now) return;
		if (f.focus) now.querySelector("button")?.focus({ preventScroll: true });
		const was = cardOf(f.was);
		if (was && !still()) drop(now, was, f.depth);
	}, [front]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: plays once per fold
	useLayoutEffect(() => {
		const el = folded ? pill.current : cardOf(front);
		if (!from.current || !el) return;
		if (!still()) morph(el, from.current, folded ? 180 : 280);
		from.current = null;
		(folded ? el : el.querySelector("button"))?.focus({ preventScroll: true });
	}, [folded]);

	// One move at a time; without motion the order just changes.
	const move = async (
		el: HTMLElement | undefined,
		play: (el: HTMLElement) => Promise<unknown>,
		then: () => void,
	) => {
		if (moving.current) return;
		moving.current = true;
		if (el && !still()) await play(el).catch(() => {});
		then();
		moving.current = false;
	};
	return {
		sorted,
		front,
		fanned: fanned && keys.length > 1,
		setFanned,
		folded,
		fold: (next: boolean) => {
			const el = next ? cardOf(front) : pill.current;
			from.current = el?.getBoundingClientRect() ?? null;
			setFanned(false);
			setFolded(next);
		},
		flip: (k: string, depth: number, focus: boolean) =>
			void move(
				cardOf(k),
				(el) => lift(el, depth),
				() => {
					flipped.current = { was: front, depth, focus };
					// Only the two trade places.
					setOrder(sorted.map((x) => (x === k ? front : x === front ? k : x)));
				},
			),
		notNow: () =>
			void move(cardOf(front), leave, () =>
				setOrder([...sorted.slice(1), front]),
			),
		cards,
		pill,
	};
}

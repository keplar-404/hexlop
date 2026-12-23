// How the approval stack's cards move (adapted from Beautiful UI, see THIRD_PARTY_NOTICES.md).
export const EASE = "cubic-bezier(0.23,1,0.32,1)";
const LIFT_MS = 140;
const DROP_MS = 240;

// Where a waiting card sits behind the front one: peeking out, or fanned up at a slight angle.
// Our cards are twice as wide as the original's, so a third of its tilt: more would hide their titles.
export const slot = (depth: number, fanned: boolean) =>
	fanned
		? `translateY(${depth === 0 ? -38 : -84}px) rotate(${depth === 0 ? 0.8 : -0.8}deg) scale(${depth === 0 ? 0.97 : 0.93})`
		: `translateY(${-(depth + 1) * 7}px) rotate(0deg) scale(${1 - (depth + 1) * 0.045}, 1)`;

const lifted = (depth: number) =>
	`translateY(-96px) rotate(${depth === 0 ? 2 : -2}deg) scale(0.98)`;

export const still = () =>
	window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// The picked card rises clear of the stack; the caller swaps the order when it is done.
export const lift = (el: HTMLElement, depth: number) =>
	el.animate(
		[
			{ transform: getComputedStyle(el).transform },
			{ transform: lifted(depth) },
		],
		{ duration: LIFT_MS, easing: "ease-out", fill: "forwards" },
	).finished;

// It drops in front while the old front tucks in behind.
export function drop(front: HTMLElement, back: HTMLElement, depth: number) {
	const timing = { duration: DROP_MS, easing: EASE };
	for (const a of front.getAnimations()) a.cancel();
	front.animate([{ transform: lifted(depth) }, { transform: "none" }], timing);
	back.animate(
		[{ transform: "none" }, { transform: slot(depth, true) }],
		timing,
	);
}

// "Not now": the front card drops down and out before it joins the back.
export const leave = (el: HTMLElement) =>
	el.animate([{ opacity: 0, transform: "translateY(8px) scale(0.98)" }], {
		duration: 120,
		easing: "ease-in",
	}).finished;

// One surface growing or shrinking from its old size (card to pill and back).
export const morph = (el: HTMLElement, from: DOMRect, ms: number) =>
	el.animate(
		[
			{ width: `${from.width}px`, height: `${from.height}px`, opacity: 0.4 },
			{ width: `${el.offsetWidth}px`, height: `${el.offsetHeight}px` },
		],
		{ duration: ms, easing: EASE },
	);

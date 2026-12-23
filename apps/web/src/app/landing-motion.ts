import type { Fx } from "./landing-reveal";

// The FAQ: one click opens an answer.
export function faqToggles({ root, on }: Fx) {
	for (const q of root.querySelectorAll<HTMLElement>(".faq-q"))
		on(q, "click", () => {
			const open = q.closest(".faq-item")?.classList.toggle("open");
			q.setAttribute("aria-expanded", String(!!open));
		});
}

// Cards: a glow follows the pointer and the card tilts a little toward it.
export function cardGlow({ root, reduced, on }: Fx) {
	const fine = matchMedia("(pointer: fine)").matches;
	const neighbours = (card: HTMLElement) =>
		card.parentElement?.matches(".bento-grid")
			? [card.previousElementSibling, card.nextElementSibling].filter(
					(n): n is HTMLElement =>
						n instanceof HTMLElement &&
						Math.abs(n.offsetTop - card.offsetTop) < 4,
				)
			: [];
	if (fine && !reduced) {
		for (const card of root.querySelectorAll<HTMLElement>(".bento-card")) {
			card.classList.add("spot");
			on(card, "pointermove", (ev) => {
				const e = ev as PointerEvent;
				const r = card.getBoundingClientRect();
				const x = (e.clientX - r.left) / r.width;
				const y = (e.clientY - r.top) / r.height;
				card.style.setProperty("--mx", `${x * 100}%`);
				card.style.setProperty("--my", `${y * 100}%`);
				// Bento: the same light, at low strength, on the near edge of the cards beside it.
				for (const n of neighbours(card)) {
					const nr = n.getBoundingClientRect();
					n.style.setProperty("--mx", `${e.clientX - nr.left}px`);
					n.style.setProperty("--my", `${e.clientY - nr.top}px`);
					n.classList.add("spill");
				}
				card.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 5}deg) rotateY(${(x - 0.5) * 5}deg)`;
			});
			on(card, "pointerleave", () => {
				card.style.transform = "";
				for (const n of neighbours(card)) n.classList.remove("spill");
			});
		}
	}
}

// The app screenshot lies back in 3D and stands up as you scroll; the nav pill tightens.
export function scrollMotion({ root, reduced, on }: Fx) {
	const shot = root.querySelector<HTMLElement>(".hero-app-wrap .shot-frame");
	if (shot && !reduced) {
		const tilt = () => {
			const p = Math.min(1, scrollY / (innerHeight * 0.6));
			shot.style.transform = `perspective(1400px) rotateX(${(1 - p) * 14}deg) scale(${0.94 + p * 0.06})`;
		};
		tilt();
		on(window, "scroll", tilt, { passive: true });
	}
	const nav = root.querySelector<HTMLElement>(".nav-wrap");
	if (nav) {
		const onScroll = () => nav.classList.toggle("scrolled", scrollY > 24);
		onScroll();
		on(window, "scroll", onScroll, { passive: true });
	}
}

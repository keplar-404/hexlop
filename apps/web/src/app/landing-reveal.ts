// Landing page effects: each takes the page root, the reduced-motion flag and `on`
// (an event listener that is removed on leave); `offs` collects other cleanups.
export type Fx = {
	root: HTMLElement;
	reduced: boolean;
	offs: (() => void)[];
	on: (
		el: HTMLElement | Window,
		type: string,
		fn: EventListener,
		opts?: AddEventListenerOptions,
	) => void;
};

// Sections fade up as they scroll in, cards one after another; the hero shows on a timer.
export function reveals({ root, reduced, offs }: Fx) {
	// 0. More of the page fades up as it scrolls in, cards one after another.
	if (!reduced)
		for (const group of root.querySelectorAll<HTMLElement>(
			".section-header-center, .bento-grid, .control-list, .pricing-grid, .faq-frame, .footer-grid",
		)) {
			const items = group.matches(".section-header-center")
				? [group]
				: [...group.children];
			items.forEach((el, i) => {
				if (!(el instanceof HTMLElement) || el.classList.contains("reveal-up"))
					return;
				el.classList.add("reveal-up");
				el.style.transitionDelay = `${(i % 4) * 90}ms`;
			});
		}

	// 1. Reveals
	const reveals = root.querySelectorAll<HTMLElement>(".reveal-up");
	const heroApp = root.querySelector<HTMLElement>("#hero-app");
	if (reduced) {
		for (const el of reveals) el.classList.add("is-visible");
		heroApp?.classList.add("is-visible");
	} else {
		for (const el of root.querySelectorAll<HTMLElement>(
			".hero-card .reveal-up",
		)) {
			const t = setTimeout(
				() => el.classList.add("is-visible"),
				Number(el.dataset.delay ?? 0),
			);
			offs.push(() => clearTimeout(t));
		}
		const t = setTimeout(() => heroApp?.classList.add("is-visible"), 460);
		offs.push(() => clearTimeout(t));
		const io = new IntersectionObserver(
			(entries) => {
				for (const e of entries)
					if (e.isIntersecting) {
						e.target.classList.add("is-visible");
						io.unobserve(e.target);
					}
			},
			{ threshold: 0.12 },
		);
		for (const el of reveals) if (!el.closest(".hero-card")) io.observe(el);
		offs.push(() => io.disconnect());
	}
}

// "How it works": the line fills and the step badges light as it scrolls in.
export function timeline({ root, reduced, on }: Fx) {
	const wrap = root.querySelector<HTMLElement>("#timelineWrap");
	const fill = root.querySelector<HTMLElement>("#timelineFill");
	const badges = root.querySelectorAll<HTMLElement>(".step-badge");
	if (wrap && fill) {
		const update = () => {
			const vh = innerHeight;
			const p = reduced
				? 1
				: Math.min(
						1,
						Math.max(
							0,
							(vh * 0.78 - wrap.getBoundingClientRect().top) / (vh * 0.45),
						),
					);
			fill.style.width = `${(p * 100).toFixed(1)}%`;
			badges.forEach((b, i) => {
				b.classList.toggle("lit", p >= i / (badges.length - 1) - 0.05);
			});
		};
		update();
		if (!reduced) on(window, "scroll", update, { passive: true });
	}
}

// Numbers count up the first time they show.
export function countUp({ root, reduced, offs }: Fx) {
	const counter = new IntersectionObserver((entries) => {
		for (const e of entries) {
			if (!e.isIntersecting) continue;
			counter.unobserve(e.target);
			const el = e.target as HTMLElement;
			const text = el.textContent ?? "";
			const m = /\d[\d,]*/.exec(text);
			if (!m || reduced || text.includes("/")) continue;
			const end = Number(m[0].replaceAll(",", ""));
			const t0 = performance.now();
			const tick = (now: number) => {
				const k = Math.min(1, (now - t0) / 1400);
				const v = Math.round(end * (1 - (1 - k) ** 3));
				el.textContent = text.replace(m[0], v.toLocaleString("en-US"));
				if (k < 1) requestAnimationFrame(tick);
			};
			requestAnimationFrame(tick);
		}
	});
	for (const dd of root.querySelectorAll(".stat-row dd")) counter.observe(dd);
	offs.push(() => counter.disconnect());
}

"use client";

import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { useEffect } from "react";

// The design's script: scroll reveals, the small demo controls, the "How it works" line and the
// grainy orange curtain canvas. Runs once on the landing page; everything is torn down on leave.
export function LandingEffects() {
	useEffect(() => {
		const root = document.querySelector<HTMLElement>(".landing");
		if (!root) return;
		const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
		const offs: (() => void)[] = [];
		const on = <K extends keyof HTMLElementEventMap>(
			el: HTMLElement | Window,
			type: K | "scroll",
			fn: EventListener,
			opts?: AddEventListenerOptions,
		) => {
			el.addEventListener(type, fn, opts);
			offs.push(() => el.removeEventListener(type, fn));
		};

		// Smooth wheel scrolling; anchors glide too. Off for reduced motion.
		if (!reduced) {
			const lenis = new Lenis({ autoRaf: true, anchors: true });
			offs.push(() => lenis.destroy());
		}

		// 0. More of the page fades up as it scrolls in, cards one after another.
		if (!reduced)
			for (const group of root.querySelectorAll<HTMLElement>(
				".section-header-center, .bento-grid, .control-list, .pricing-grid, .faq-frame, .footer-grid",
			)) {
				const items = group.matches(".section-header-center")
					? [group]
					: [...group.children];
				items.forEach((el, i) => {
					if (
						!(el instanceof HTMLElement) ||
						el.classList.contains("reveal-up")
					)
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

		// 2. Demo controls
		const toggle = root.querySelector<HTMLElement>("#stepsToggle");
		const list = root.querySelector<HTMLElement>("#stepsList");
		if (toggle && list)
			on(toggle, "click", () => {
				const collapsed = list.classList.toggle("collapsed");
				toggle.setAttribute("aria-expanded", String(!collapsed));
			});
		const tabs = root.querySelectorAll<HTMLElement>(".right-tab");
		for (const tab of tabs)
			on(tab, "click", () => {
				for (const t of tabs) {
					t.classList.toggle("active", t === tab);
					t.setAttribute("aria-selected", String(t === tab));
				}
			});
		const take = root.querySelector<HTMLElement>("#takeControlBtn");
		if (take)
			on(take, "click", () => {
				const active = take.classList.toggle("active");
				const label = take.querySelector("span");
				if (label) label.textContent = active ? "In control" : "Take control";
			});
		for (const q of root.querySelectorAll<HTMLElement>(".faq-q"))
			on(q, "click", () => {
				const open = q.closest(".faq-item")?.classList.toggle("open");
				q.setAttribute("aria-expanded", String(!!open));
			});

		// 3. "How it works" line fills as it scrolls in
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

		// 4. Curtain: three.js shader, loaded on demand. The CSS gradient on .curtain-card shows until then.
		let gone = false;
		void import("./landing-curtain").then(({ mountCurtain }) => {
			if (gone) return;
			for (const c of root.querySelectorAll<HTMLCanvasElement>(
				".curtain-canvas",
			)) {
				try {
					offs.push(mountCurtain(c, reduced));
				} catch {
					// No WebGL: keep the CSS gradient.
				}
			}
		});
		offs.push(() => {
			gone = true;
		});

		// 6. Numbers count up the first time they show.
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

		// 7. Cards: a glow follows the pointer and the card tilts a little toward it.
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

		// 8. The app screenshot lies back in 3D under the hero and stands up as you scroll.
		const shot = root.querySelector<HTMLElement>(".hero-app-wrap .shot-frame");
		if (shot && !reduced) {
			const tilt = () => {
				const p = Math.min(1, scrollY / (innerHeight * 0.6));
				shot.style.transform = `perspective(1400px) rotateX(${(1 - p) * 14}deg) scale(${0.94 + p * 0.06})`;
			};
			tilt();
			on(window, "scroll", tilt, { passive: true });
		}

		// 9. The dot wave behind "Everything included" (three.js, on demand).
		const dots = root.querySelector<HTMLCanvasElement>(
			"canvas[data-particles]",
		);
		if (dots)
			void import("./landing-particles").then(({ mountParticles }) => {
				if (gone) return;
				try {
					offs.push(mountParticles(dots, reduced));
				} catch {
					// No WebGL: the section stays plain.
				}
			});

		// 5. Nav: a denser, tighter pill once the page scrolls.
		const nav = root.querySelector<HTMLElement>(".nav-wrap");
		if (nav) {
			const onScroll = () => nav.classList.toggle("scrolled", scrollY > 24);
			onScroll();
			on(window, "scroll", onScroll, { passive: true });
		}

		return () => {
			for (const off of offs) off();
		};
	}, []);
	return null;
}

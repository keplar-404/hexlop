"use client";

import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { useEffect } from "react";
import { cardGlow, demoControls, scrollMotion } from "./landing-motion";
import { countUp, type Fx, reveals, timeline } from "./landing-reveal";

// The design's script: scroll reveals, the small demo controls, the "How it works" line and the
// grainy orange curtain canvas. Runs once on the landing page; everything is torn down on leave.
export function LandingEffects() {
	useEffect(() => {
		const root = document.querySelector<HTMLElement>(".landing");
		if (!root) return;
		const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
		const offs: (() => void)[] = [];
		const on: Fx["on"] = (el, type, fn, opts) => {
			el.addEventListener(type, fn, opts);
			offs.push(() => el.removeEventListener(type, fn));
		};
		const fx = { root, reduced, offs, on };

		// Smooth wheel scrolling; anchors glide too. Off for reduced motion.
		if (!reduced) {
			const lenis = new Lenis({ autoRaf: true, anchors: true });
			offs.push(() => lenis.destroy());
		}

		reveals(fx);
		demoControls(fx);
		timeline(fx);
		countUp(fx);
		cardGlow(fx);
		scrollMotion(fx);

		// Curtain: three.js shader, loaded on demand. The CSS gradient on .curtain-card shows until then.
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

		// The dot wave behind "Everything included" (three.js, on demand).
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

		return () => {
			for (const off of offs) off();
		};
	}, []);
	return null;
}

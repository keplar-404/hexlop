import { PLANS } from "@repo/shared/credits";
import Image from "next/image";
import Link from "next/link";
import { DemoVideo } from "../landing-demo";

// The first screen: what Hexlop is, sign-up, the product shot.
export function Hero({ start }: { start: string }) {
	return (
		<>
			{/* 2. HERO */}
			<section className="hero-outer" aria-label="Introduction">
				<div className="curtain-card hero-card">
					<canvas
						className="curtain-canvas"
						data-curtain="hero"
						role="img"
						aria-label="Warm grainy vertical orange light curtain fading into black"
					></canvas>
					<div className="curtain-reveal">
						<div className="hero-pill reveal-up" data-delay="100">
							<span className="hero-pill-dot" aria-hidden="true"></span>
							Your own AI team, working while you're away
						</div>
						<h1 className="hero-h1 reveal-up" data-delay="180">
							<span>Hire a team of AI agents</span>
							<span>that never logs off</span>
						</h1>
						<p className="hero-sub reveal-up" data-delay="280">
							Named agents with their own memory and their own cloud computer.
							They use your apps, run on a schedule, and wait for your OK before
							anything important.
						</p>
						<div className="hero-ctas reveal-up" data-delay="360">
							<Link href={start} className="btn btn-white">
								Get started
							</Link>
							<DemoVideo />
						</div>
						<p className="hero-micro reveal-up" data-delay="420">
							From ${PLANS.starter.price} a month · bring your own model keys ·
							cancel any time
						</p>
					</div>
				</div>

				{/* The real app: an agent's chat with its routines (demo data). */}
				<div className="hero-app-wrap hero-app-reveal" id="hero-app">
					<div className="shot-frame">
						<Image
							src="/landing/app.webp"
							alt="Hexlop: an agent's chat, with its routines in the side panel"
							width={3200}
							height={1880}
							unoptimized
							priority
							sizes="(min-width: 1100px) 1060px, 100vw"
						/>
					</div>
				</div>
			</section>
		</>
	);
}

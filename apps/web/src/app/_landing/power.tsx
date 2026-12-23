import { SIZES } from "@repo/shared/computer-sizes";
import { PowerDemo } from "./power-demo";

const { "2x4": small, "8x8": big } = SIZES;

// The computer's power is the user's to set: the Resource monitor, live and playable.
export function Power() {
	return (
		<section className="section showcase-outer" id="power">
			<div className="showcase-card showcase-flip">
				<div className="desktop-mock-wrap reveal-up">
					<div className="desktop-halo" aria-hidden="true" />
					<PowerDemo />
				</div>
				<div className="showcase-copy">
					<span className="pill-label">RESOURCE MONITOR</span>
					<h2 className="section-heading">Your computer, your call</h2>
					<p className="section-sub">
						See what your agents use, second by second, and give them more power
						when the work gets heavy. Try it here: pick a size and watch the
						load drop.
					</p>
					<ul className="groups-points">
						<li>
							<strong>
								From {small.cpu} to {big.cpu} CPU
							</strong>
							: go up or down any time. Files, logins and apps move over.
						</li>
						<li>
							<strong>Pay for what you pick</strong>: {small.perMin} to{" "}
							{big.perMin} credits a minute, charged by the second.
						</li>
						<li>
							<strong>One switch</strong> turns it on or off. Off costs nothing.
						</li>
						<li>
							<strong>See every agent's share</strong> of the CPU and memory,
							live.
						</li>
					</ul>
				</div>
			</div>
		</section>
	);
}

import { PLANS } from "@repo/shared/credits";
import Link from "next/link";
import { Face } from "../landing-face";

// The last call to sign up.
export function FinalCta({ start }: { start: string }) {
	return (
		<>
			{/* 12. FINAL CTA */}
			<section className="final-cta-outer" id="final-cta">
				<div className="curtain-card final-cta-card">
					<canvas
						className="curtain-canvas"
						data-curtain="cta"
						role="img"
						aria-label="Warm grainy vertical orange light curtain"
					></canvas>
					<div className="curtain-reveal">
						<div className="cta-faces" aria-hidden="true">
							<span className="cta-face">
								<Face shape="controller" color="#ff7a1a" size={52} />
							</span>
							<span className="cta-face">
								<Face shape="lightbulb" color="#4cb3ff" size={52} />
							</span>
							<span className="cta-face">
								<Face shape="witch-hat" color="#f5b83d" size={52} />
							</span>
							<span className="cta-face">
								<Face shape="rocket" color="#ff6b8a" size={52} />
							</span>
							<span className="cta-face">
								<Face shape="mug" color="#3dd9a4" size={52} />
							</span>
						</div>
						<h2 className="final-cta-h2">Meet your first agent</h2>
						<p className="final-cta-sub">
							Plans from ${PLANS.starter.price} a month. Your team is ready in a
							minute.
						</p>
						<Link href={start} className="btn btn-black orbit-border cta-orbit">
							Get started
						</Link>
					</div>
				</div>
			</section>
		</>
	);
}

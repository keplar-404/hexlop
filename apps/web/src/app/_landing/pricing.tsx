import { planPower } from "@repo/shared/computer-sizes";
import { PACK, PAID, PLANS, TAX_NOTE } from "@repo/shared/credits";
import Link from "next/link";
import { FEATURES, PERKS } from "./data";

// Plans and the credit pack, from the product's own numbers.
export function Pricing({ start }: { start: string }) {
	return (
		<>
			{/* 10. PRICING: the same plans and words as Settings > Plan & usage. */}
			<section className="section" id="pricing">
				<div className="container">
					<div className="section-header-center">
						<span className="pill-label">PRICING</span>
						<h2 className="section-heading">
							Bring your own keys, or use ours
						</h2>
						<p className="section-sub">
							Every plan has every feature, and credits work on all of them. On
							every plan, chat on your own AI keys costs 0 credits. {TAX_NOTE}
						</p>
					</div>
					<div className="pricing-grid">
						{PAID.map((id) => {
							const p = PLANS[id];
							return (
								<article
									key={id}
									className={`plan-card${id === "premium" ? " plan-premium orbit-border" : ""}`}
								>
									<p className="plan-name">{p.name}</p>
									<p className="plan-price">
										${p.price}
										<span> / mo</span>
									</p>
									<p className="plan-credits">
										{p.credits.toLocaleString("en-US")} credits / mo
									</p>
									<p className="plan-perk">{PERKS[id]}</p>
									<ul className="plan-list">
										<li>
											<span className="plan-check">✓</span>
											{planPower(id)}
										</li>
										{FEATURES.map((f) => (
											<li key={f}>
												<span className="plan-check">✓</span>
												{f}
											</li>
										))}
									</ul>
									<Link
										href={start}
										className={`btn plan-btn ${id === "premium" ? "btn-orange" : "btn-secondary"}`}
									>
										Choose {p.name}
									</Link>
								</article>
							);
						})}
					</div>
					<div className="addon-strip">
						<div>
							<div className="addon-title">
								Credit pack: {PACK.credits.toLocaleString("en-US")} credits for
								${PACK.price}
							</div>
							<div className="addon-sub">
								Use them on any feature. They never expire and are used after
								your plan's. Chat on your own AI keys needs a plan.
							</div>
						</div>
						<Link href={start} className="btn btn-secondary">
							Buy
						</Link>
					</div>
				</div>
			</section>
		</>
	);
}

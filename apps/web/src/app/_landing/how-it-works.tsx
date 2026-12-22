import { Face } from "../landing-face";
import { APPS } from "./data";

// How it works, in steps.
export function HowItWorks() {
	return (
		<>
			{/* 9. HOW IT WORKS */}
			<section className="section" id="how-it-works">
				<div className="container">
					<div className="section-header-center">
						<span className="pill-label">HOW IT WORKS</span>
						<h2 className="section-heading">
							From first agent to a running team
						</h2>
						<p className="section-sub">
							Four steps. Each takes a minute or two.
						</p>
					</div>
					<ol className="how-grid">
						<li className="how-card reveal-up">
							<div className="how-visual">
								<div className="how-hire">
									<Face shape="controller" color="#ff7a1a" size={30} />
									<span>Hire new teammate</span>
									<kbd>Ctrl K</kbd>
								</div>
								<div className="how-faces">
									<Face shape="witch-hat" color="#f5b83d" size={34} />
									<Face shape="magnifier" color="#3dd9a4" size={34} />
									<Face shape="rocket" color="#ff6b8a" size={34} />
									<Face shape="lightbulb" color="#4cb3ff" size={34} />
								</div>
							</div>
							<span className="how-num">01</span>
							<h3 className="step-title">Hire an agent</h3>
							<p className="step-desc">
								Give it a name and a face. The name is its role: call it "SEO
								Wizard" and it works like one.
							</p>
						</li>
						<li className="how-card reveal-up">
							<div className="how-visual">
								<div className="how-apps">
									{APPS.map(([slug, name]) => (
										<span key={slug} className="how-app" title={name}>
											{/* biome-ignore lint/performance/noImgElement: tiny remote brand mark */}
											<img
												src={`https://cdn.simpleicons.org/${slug}/ffffff`}
												alt={name}
												width={18}
												height={18}
											/>
										</span>
									))}
								</div>
							</div>
							<span className="how-num">02</span>
							<h3 className="step-title">Connect your apps</h3>
							<p className="step-desc">
								Sign in once. Your passwords and keys stay with the connector,
								never with Hexlop.
							</p>
						</li>
						<li className="how-card reveal-up">
							<div className="how-visual">
								<div className="how-rows">
									<div className="routine-row">
										Every weekday · 08:00<span>Schedule</span>
									</div>
									<div className="routine-row">
										New email in Gmail<span>App event</span>
									</div>
								</div>
							</div>
							<span className="how-num">03</span>
							<h3 className="step-title">Set a routine</h3>
							<p className="step-desc">
								On a schedule, or when something happens in one of your apps.
							</p>
						</li>
						<li className="how-card reveal-up">
							<div className="how-visual">
								<div className="how-approve">
									<p>Send 2 follow-ups to Globex?</p>
									<div>
										<span className="btn btn-secondary">Reject</span>
										<span className="btn btn-orange">Approve</span>
									</div>
								</div>
							</div>
							<span className="how-num">04</span>
							<h3 className="step-title">Approve and relax</h3>
							<p className="step-desc">
								Anything important waits as a draft for your OK, for up to 7
								days.
							</p>
						</li>
					</ol>
				</div>
			</section>
		</>
	);
}

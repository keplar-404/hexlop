import { Face } from "../landing-face";

// Agents: named, with memory and a cloud computer each.
export function Agents() {
	return (
		<>
			{/* 4. GIVE EACH AGENT A JOB */}
			<section className="section" id="agents">
				<div className="container">
					<div className="section-header-center">
						<span className="pill-label">AGENTS</span>
						<h2 className="section-heading">Give each agent a job</h2>
						<p className="section-sub">
							Pick a template or describe your own. Every agent gets a name, a
							face, a temperament, and memory of everything you've worked on
							together.
						</p>
					</div>

					<div className="jobs-grid">
						{/* 1. Inbox Manager (Blue light bulb) */}
						<article className="job-card reveal-up">
							<div className="agent-face-wrap agent-bob">
								<Face shape="lightbulb" color="#4cb3ff" size={56} live />
							</div>
							<h3 className="job-name">Inbox Manager</h3>
							<p className="job-desc">
								Triage, drafts, and flags before your morning coffee.
							</p>
						</article>

						{/* 2. SEO Wizard (Yellow wizard hat) */}
						<article className="job-card reveal-up">
							<div className="agent-face-wrap agent-bob">
								<Face shape="witch-hat" color="#f5b83d" size={56} live />
							</div>
							<h3 className="job-name">SEO Wizard</h3>
							<p className="job-desc">
								Keywords, briefs, and publish-ready drafts.
							</p>
						</article>

						{/* 3. Researcher (Green magnifier) */}
						<article className="job-card reveal-up">
							<div className="agent-face-wrap agent-bob">
								<Face shape="magnifier" color="#3dd9a4" size={56} live />
							</div>
							<h3 className="job-name">Researcher</h3>
							<p className="job-desc">
								Deep dives with sources, in a doc you can share.
							</p>
						</article>

						{/* 4. Sales Outreach (Orange gamepad) */}
						<article className="job-card reveal-up">
							<div className="agent-face-wrap agent-bob">
								<Face shape="controller" color="#ff7a1a" size={56} live />
							</div>
							<h3 className="job-name">Sales Outreach</h3>
							<p className="job-desc">
								Finds leads, personalises, and books the call.
							</p>
						</article>

						{/* 5. Content Writer (Pink rocket) */}
						<article className="job-card reveal-up">
							<div className="agent-face-wrap agent-bob">
								<Face shape="rocket" color="#ff6b8a" size={56} live />
							</div>
							<h3 className="job-name">Content Writer</h3>
							<p className="job-desc">
								Posts, newsletters, and threads in your voice.
							</p>
						</article>

						{/* 6. Calendar Assistant (Green mug) */}
						<article className="job-card reveal-up">
							<div className="agent-face-wrap agent-bob">
								<Face shape="mug" color="#3dd9a4" size={56} live />
							</div>
							<h3 className="job-name">Calendar Assistant</h3>
							<p className="job-desc">Scheduling, reminders, and follow-ups.</p>
						</article>

						{/* 7. Bug Triage (Purple speech bubble) */}
						<article className="job-card reveal-up">
							<div className="agent-face-wrap agent-bob">
								<Face shape="chat" color="#8b7cf6" size={56} live />
							</div>
							<h3 className="job-name">Bug Triage</h3>
							<p className="job-desc">
								Reproduces, isolates, and hands you a fix.
							</p>
						</article>

						{/* 8. Chief of Staff (White ghost) */}
						<article className="job-card reveal-up">
							<div className="agent-face-wrap agent-bob">
								<Face shape="ghost" color="#e5e5e5" size={56} live />
							</div>
							<h3 className="job-name">Chief of Staff</h3>
							<p className="job-desc">
								Your second brain for everything in between.
							</p>
						</article>
					</div>

					<p className="jobs-caption">
						Name an agent and it takes the role, no setup. Add your own
						instructions anytime.
					</p>
				</div>
			</section>
		</>
	);
}

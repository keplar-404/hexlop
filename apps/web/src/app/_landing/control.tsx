// You stay in control: approvals, questions, limits.
export function Control() {
	return (
		<>
			{/* 8. YOU STAY IN CONTROL */}
			<section className="section" id="control">
				<div className="container">
					<span className="pill-label">YOU STAY IN CONTROL</span>
					<h2 className="section-heading">Always on, never out of control</h2>

					<div className="control-list">
						<div className="control-row">
							<div className="control-icon">
								<svg
									aria-hidden="true"
									width="16"
									height="16"
									viewBox="0 0 24 24"
									fill="none"
									stroke="currentColor"
									strokeWidth="1.75"
									strokeLinecap="round"
									strokeLinejoin="round"
								>
									<line x1="4" y1="7" x2="20" y2="7" />
									<circle cx="9" cy="7" r="2" />
									<line x1="4" y1="17" x2="20" y2="17" />
									<circle cx="15" cy="17" r="2" />
								</svg>
							</div>
							<h3 className="control-title">Three modes</h3>
							<p className="control-desc">
								Ask (asks before each action) · Plan (reads only) · Full (runs
								on its own).
							</p>
						</div>

						<div className="control-row">
							<div className="control-icon">
								<svg
									aria-hidden="true"
									width="16"
									height="16"
									viewBox="0 0 24 24"
									fill="none"
									stroke="currentColor"
									strokeWidth="1.75"
									strokeLinecap="round"
									strokeLinejoin="round"
								>
									<circle cx="12" cy="12" r="9" />
									<polyline points="12 7 12 12 15 14" />
								</svg>
							</div>
							<h3 className="control-title">Approvals that wait for you</h3>
							<p className="control-desc">
								Routine actions arrive as drafts; Approve / Reject; they wait up
								to 7 days.
							</p>
						</div>

						<div className="control-row">
							<div className="control-icon">
								<svg
									aria-hidden="true"
									width="16"
									height="16"
									viewBox="0 0 24 24"
									fill="none"
									stroke="currentColor"
									strokeWidth="1.75"
									strokeLinecap="round"
									strokeLinejoin="round"
								>
									<rect x="5" y="11" width="14" height="10" rx="2" />
									<path d="M8 11V7a4 4 0 0 1 8 0v4" />
								</svg>
							</div>
							<h3 className="control-title">Private by design</h3>
							<p className="control-desc">
								App sign-ins and keys are held by the connector, never stored by
								Hexlop; your files are scoped to you.
							</p>
						</div>
					</div>
				</div>
			</section>
		</>
	);
}

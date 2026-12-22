// Bento cards: its own computer, its memory, its routines.
export function BentoAgent() {
	return (
		<>
			{/* Card 2: Every agent has its own computer */}
			<article className="bento-card">
				<div className="bento-visual" style={{ padding: "12px" }}>
					<div className="bento-linux">
						<div className="bento-linux-top">
							<span>Hexlop Linux</span>
							<span>Chrome · Office · GIMP</span>
						</div>
						<div className="bento-linux-win">
							<div className="bento-chrome-bar">
								<span className="bento-chrome-url">news.ycombinator.com</span>
							</div>
							<div className="bento-chrome-body">
								<div className="bento-skeleton" style={{ width: "62%" }}></div>
								<div className="bento-skeleton" style={{ width: "88%" }}></div>
								<div
									className="bento-skeleton"
									style={{ width: "45%", background: "var(--accent)" }}
								></div>
							</div>
						</div>
					</div>
				</div>
				<h3 className="bento-title">Every agent has its own computer</h3>
				<p className="bento-desc">
					A real Linux desktop with the apps a normal computer has: Chrome,
					LibreOffice, GIMP, a terminal and files. They browse, write code, fill
					forms and make documents.
				</p>
			</article>

			{/* Card 3: Remembers you */}
			<article className="bento-card">
				<div className="bento-visual">
					<div className="memory-card">
						<div className="memory-head">
							<span>Agent memory</span>
							<span style={{ color: "var(--ink-muted)", fontWeight: "400" }}>
								Editable
							</span>
						</div>
						<div className="memory-item">Prefers short, direct replies</div>
						<div className="memory-item">Q2 launch target: May 14</div>
						<div className="memory-item">Nora is primary renewal contact</div>
					</div>
				</div>
				<h3 className="bento-title">Remembers you</h3>
				<p className="bento-desc">
					Each agent keeps its own memory of your projects, people, and
					preferences. Read and edit it anytime.
				</p>
			</article>

			{/* Card 4: Takes initiative */}
			<article className="bento-card">
				<div className="bento-visual">
					<div className="routine-card">
						<div className="routine-top">
							<span style={{ fontSize: "12px", fontWeight: "600" }}>
								Routines
							</span>
							<span className="routine-badge">Active</span>
						</div>
						<div className="routine-row">
							Every weekday · 08:00
							<span>Schedule</span>
						</div>
						<div className="routine-row">
							New email in Gmail → run
							<span>Trigger</span>
						</div>
					</div>
				</div>
				<h3 className="bento-title">Takes initiative</h3>
				<p className="bento-desc">
					Routines on a schedule (daily, weekdays, weekly, monthly) or when
					something happens in an app.
				</p>
			</article>
		</>
	);
}

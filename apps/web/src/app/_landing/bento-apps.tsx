// Bento card: works in your apps (their logos).
export function BentoApps() {
	return (
		<>
			{/* Card 1: Works in your apps */}
			<article className="bento-card">
				<div className="bento-visual">
					<div className="apps-grid">
						<div className="app-tile" title="Gmail">
							<svg
								aria-hidden="true"
								width="20"
								height="20"
								viewBox="0 0 24 24"
								fill="none"
								stroke="#fafafa"
								strokeWidth="1.75"
								strokeLinecap="round"
								strokeLinejoin="round"
							>
								<rect x="3" y="5" width="18" height="14" rx="2" />
								<polyline points="3 7 12 13 21 7" />
							</svg>
						</div>
						<div className="app-tile" title="Slack">
							<svg
								aria-hidden="true"
								width="20"
								height="20"
								viewBox="0 0 24 24"
								fill="none"
								stroke="#fafafa"
								strokeWidth="1.75"
								strokeLinecap="round"
								strokeLinejoin="round"
							>
								<line x1="8" y1="3" x2="8" y2="21" />
								<line x1="16" y1="3" x2="16" y2="21" />
								<line x1="3" y1="8" x2="21" y2="8" />
								<line x1="3" y1="16" x2="21" y2="16" />
							</svg>
						</div>
						<div className="app-tile" title="Sheets">
							<svg
								aria-hidden="true"
								width="20"
								height="20"
								viewBox="0 0 24 24"
								fill="none"
								stroke="#fafafa"
								strokeWidth="1.75"
								strokeLinecap="round"
								strokeLinejoin="round"
							>
								<rect x="3" y="3" width="18" height="18" rx="2" />
								<line x1="3" y1="9" x2="21" y2="9" />
								<line x1="9" y1="9" x2="9" y2="21" />
							</svg>
						</div>
						<div className="app-tile" title="Notion">
							<svg
								aria-hidden="true"
								width="20"
								height="20"
								viewBox="0 0 24 24"
								fill="none"
								stroke="#fafafa"
								strokeWidth="1.75"
								strokeLinecap="round"
								strokeLinejoin="round"
							>
								<rect x="4" y="4" width="16" height="16" rx="2" />
								<path d="M9 16V8l6 8V8" />
							</svg>
						</div>
						<div className="app-tile" title="GitHub">
							<svg
								aria-hidden="true"
								width="20"
								height="20"
								viewBox="0 0 24 24"
								fill="none"
								stroke="#fafafa"
								strokeWidth="1.75"
								strokeLinecap="round"
								strokeLinejoin="round"
							>
								<circle cx="12" cy="12" r="9" />
								<path d="M9 16c0-2 1-3 3-3s3 1 3 3" />
								<circle cx="9.5" cy="10" r="1" />
								<circle cx="14.5" cy="10" r="1" />
							</svg>
						</div>
						<div className="app-tile" title="Calendar">
							<svg
								aria-hidden="true"
								width="20"
								height="20"
								viewBox="0 0 24 24"
								fill="none"
								stroke="#fafafa"
								strokeWidth="1.75"
								strokeLinecap="round"
								strokeLinejoin="round"
							>
								<rect x="3" y="5" width="18" height="16" rx="2" />
								<line x1="3" y1="10" x2="21" y2="10" />
								<line x1="8" y1="3" x2="8" y2="7" />
								<line x1="16" y1="3" x2="16" y2="7" />
							</svg>
						</div>
					</div>
				</div>
				<h3 className="bento-title">Works in your apps</h3>
				<p className="bento-desc">
					Gmail, Slack, Sheets, Notion, GitHub, Calendar and 1,000+ more,
					through secure connections. Your passwords never touch Hexlop.
				</p>
			</article>
		</>
	);
}

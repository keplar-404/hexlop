// Bento cards: media it makes, and the playbook it follows.
export function BentoMedia() {
	return (
		<>
			{/* Card 5: Makes things */}
			<article className="bento-card">
				<div className="bento-visual">
					<div className="media-grid">
						<div className="media-tile">
							<div className="media-icon">
								<svg
									aria-hidden="true"
									width="16"
									height="16"
									viewBox="0 0 24 24"
									fill="none"
									stroke="#fafafa"
									strokeWidth="1.75"
									strokeLinecap="round"
									strokeLinejoin="round"
								>
									<rect x="3" y="4" width="18" height="16" rx="2" />
									<circle cx="8.5" cy="9.5" r="1.5" />
									<polyline points="21 16 16 11 5 20" />
								</svg>
							</div>
							<div>
								<div className="media-label">Image</div>
								<div className="media-sub">16:9 · 1:1</div>
							</div>
						</div>
						<div className="media-tile">
							<div className="media-icon">
								<svg
									aria-hidden="true"
									width="16"
									height="16"
									viewBox="0 0 24 24"
									fill="none"
									stroke="#fafafa"
									strokeWidth="1.75"
									strokeLinecap="round"
									strokeLinejoin="round"
								>
									<polygon points="6 4 20 12 6 20 6 4" />
								</svg>
							</div>
							<div>
								<div className="media-label">Video</div>
								<div className="media-sub">00:18 clip</div>
							</div>
						</div>
						<div className="media-tile">
							<div className="media-icon">
								<svg
									aria-hidden="true"
									width="16"
									height="16"
									viewBox="0 0 24 24"
									fill="none"
									stroke="#fafafa"
									strokeWidth="1.75"
									strokeLinecap="round"
									strokeLinejoin="round"
								>
									<path d="M4 12h2M9 7v10M14 4v16M19 9v6" />
								</svg>
							</div>
							<div>
								<div className="media-label">Music</div>
								<div className="media-sub">Voice · audio</div>
							</div>
						</div>
						<div className="media-tile">
							<div className="media-icon">
								<svg
									aria-hidden="true"
									width="16"
									height="16"
									viewBox="0 0 24 24"
									fill="none"
									stroke="#fafafa"
									strokeWidth="1.75"
									strokeLinecap="round"
									strokeLinejoin="round"
								>
									<path d="M6 3h9l5 5v13H6V3Z" />
									<polyline points="15 3 15 8 20 8" />
								</svg>
							</div>
							<div>
								<div className="media-label">Docs</div>
								<div className="media-sub">Shareable</div>
							</div>
						</div>
					</div>
				</div>
				<h3 className="bento-title">Makes things</h3>
				<p className="bento-desc">
					Images, short videos, music, voiceovers, slides and documents, made on
					the model you pick and ready to share or download.
				</p>
			</article>

			{/* Card 6: Follows your playbook */}
			<article className="bento-card">
				<div className="bento-visual">
					<div className="playbook-card">
						<div className="playbook-line">
							<span>/skills/onboarding/</span>
						</div>
						<div className="playbook-line" style={{ paddingLeft: "12px" }}>
							<span>SKILL.md</span>
							<span className="playbook-tag">Loaded</span>
						</div>
						<div className="playbook-line" style={{ paddingLeft: "12px" }}>
							<span>mcp-crm-server</span>
							<span className="playbook-tag">MCP</span>
						</div>
					</div>
				</div>
				<h3 className="bento-title">Follows your playbook</h3>
				<p className="bento-desc">
					Upload skills (a folder with SKILL.md) and plug in your own MCP
					servers.
				</p>
			</article>
		</>
	);
}

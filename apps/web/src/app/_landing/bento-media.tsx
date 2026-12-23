import { LineIcon } from "./line-icon";

const MEDIA = [
	{
		label: "Image",
		sub: "16:9 · 1:1",
		shape: (
			<>
				<rect x="3" y="4" width="18" height="16" rx="2" />
				<circle cx="8.5" cy="9.5" r="1.5" />
				<polyline points="21 16 16 11 5 20" />
			</>
		),
	},
	{
		label: "Video",
		sub: "00:18 clip",
		shape: <polygon points="6 4 20 12 6 20 6 4" />,
	},
	{
		label: "Music",
		sub: "Voice · audio",
		shape: <path d="M4 12h2M9 7v10M14 4v16M19 9v6" />,
	},
	{
		label: "Docs",
		sub: "Shareable",
		shape: (
			<>
				<path d="M6 3h9l5 5v13H6V3Z" />
				<polyline points="15 3 15 8 20 8" />
			</>
		),
	},
];

// Bento cards: media it makes, and the playbook it follows.
export function BentoMedia() {
	return (
		<>
			{/* Card 5: Makes things */}
			<article className="bento-card">
				<div className="bento-visual">
					<div className="media-grid">
						{MEDIA.map(({ label, sub, shape }) => (
							<div key={label} className="media-tile">
								<div className="media-icon">
									<LineIcon>{shape}</LineIcon>
								</div>
								<div>
									<div className="media-label">{label}</div>
									<div className="media-sub">{sub}</div>
								</div>
							</div>
						))}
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

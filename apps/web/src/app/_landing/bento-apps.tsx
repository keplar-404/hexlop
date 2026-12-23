import { LineIcon } from "./line-icon";

const APPS = [
	{
		name: "Gmail",
		shape: (
			<>
				<rect x="3" y="5" width="18" height="14" rx="2" />
				<polyline points="3 7 12 13 21 7" />
			</>
		),
	},
	{
		name: "Slack",
		shape: (
			<>
				<line x1="8" y1="3" x2="8" y2="21" />
				<line x1="16" y1="3" x2="16" y2="21" />
				<line x1="3" y1="8" x2="21" y2="8" />
				<line x1="3" y1="16" x2="21" y2="16" />
			</>
		),
	},
	{
		name: "Sheets",
		shape: (
			<>
				<rect x="3" y="3" width="18" height="18" rx="2" />
				<line x1="3" y1="9" x2="21" y2="9" />
				<line x1="9" y1="9" x2="9" y2="21" />
			</>
		),
	},
	{
		name: "Notion",
		shape: (
			<>
				<rect x="4" y="4" width="16" height="16" rx="2" />
				<path d="M9 16V8l6 8V8" />
			</>
		),
	},
	{
		name: "GitHub",
		shape: (
			<>
				<circle cx="12" cy="12" r="9" />
				<path d="M9 16c0-2 1-3 3-3s3 1 3 3" />
				<circle cx="9.5" cy="10" r="1" />
				<circle cx="14.5" cy="10" r="1" />
			</>
		),
	},
	{
		name: "Calendar",
		shape: (
			<>
				<rect x="3" y="5" width="18" height="16" rx="2" />
				<line x1="3" y1="10" x2="21" y2="10" />
				<line x1="8" y1="3" x2="8" y2="7" />
				<line x1="16" y1="3" x2="16" y2="7" />
			</>
		),
	},
];

// Bento card: works in your apps (their logos).
export function BentoApps() {
	return (
		<>
			{/* Card 1: Works in your apps */}
			<article className="bento-card">
				<div className="bento-visual">
					<div className="apps-grid">
						{APPS.map(({ name, shape }) => (
							<div key={name} className="app-tile" title={name}>
								<LineIcon size={20}>{shape}</LineIcon>
							</div>
						))}
					</div>
				</div>
				<h3 className="bento-title">Works in your apps</h3>
				<p className="bento-desc">
					Gmail, Slack, Sheets, Notion, GitHub, Calendar and 2,500+ more,
					through secure connections. Your passwords never touch Hexlop.
				</p>
			</article>
		</>
	);
}

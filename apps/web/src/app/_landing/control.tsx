import { LineIcon } from "./line-icon";

const ROWS = [
	{
		title: "Three modes",
		text: "Ask (asks before each action) · Plan (reads only) · Full (runs on its own).",
		shape: (
			<>
				<line x1="4" y1="7" x2="20" y2="7" />
				<circle cx="9" cy="7" r="2" />
				<line x1="4" y1="17" x2="20" y2="17" />
				<circle cx="15" cy="17" r="2" />
			</>
		),
	},
	{
		title: "Approvals that wait for you",
		text: "Routine actions arrive as drafts; Approve / Reject; they wait up to 7 days.",
		shape: (
			<>
				<circle cx="12" cy="12" r="9" />
				<polyline points="12 7 12 12 15 14" />
			</>
		),
	},
	{
		title: "Private by design",
		text: "App sign-ins and keys are held by the connector, never stored by Hexlop; your files are scoped to you.",
		shape: (
			<>
				<rect x="5" y="11" width="14" height="10" rx="2" />
				<path d="M8 11V7a4 4 0 0 1 8 0v4" />
			</>
		),
	},
];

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
						{ROWS.map(({ title, text, shape }) => (
							<div key={title} className="control-row">
								<div className="control-icon">
									<LineIcon>{shape}</LineIcon>
								</div>
								<h3 className="control-title">{title}</h3>
								<p className="control-desc">{text}</p>
							</div>
						))}
					</div>
				</div>
			</section>
		</>
	);
}

import { MORE, STATS } from "./data";

// Everything included, with the dot wave behind it.
export function Features() {
	return (
		<>
			{/* EVERYTHING INCLUDED: the numbers, then what the other sections skip. */}
			<section className="section features-section" id="features">
				<canvas
					className="particles-canvas"
					data-particles
					role="img"
					aria-label="A field of orange dots rolling like a slow wave"
				/>
				<div className="container">
					<span className="pill-label">EVERYTHING INCLUDED</span>
					<h2 className="section-heading">One workspace, every tool</h2>
					<dl className="stat-row reveal-up">
						{STATS.map(([n, label]) => (
							<div key={label}>
								<dt>{label}</dt>
								<dd>{n}</dd>
							</div>
						))}
					</dl>
					<div className="control-list">
						{MORE.map(([Icon, name, text]) => (
							<div key={name} className="control-row">
								<div className="control-icon">
									<Icon size={16} aria-hidden="true" />
								</div>
								<h3 className="control-title">{name}</h3>
								<p className="control-desc">{text}</p>
							</div>
						))}
					</div>
				</div>
			</section>
		</>
	);
}

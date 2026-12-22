import { BentoAgent } from "./bento-agent";
import { BentoApps } from "./bento-apps";
import { BentoMedia } from "./bento-media";

// Routines: on a schedule or an app event, with approvals.
export function Routines() {
	return (
		<>
			{/* 5. AGENTS THAT GET WORK DONE (BENTO) */}
			<section className="section" id="routines">
				<div className="container">
					<div className="section-header-center">
						<span className="pill-label">AGENTS THAT GET WORK DONE</span>
						<h2 className="section-heading">
							They don't answer questions.
							<br />
							They finish the work.
						</h2>
					</div>

					<div className="bento-grid">
						<BentoApps />
						<BentoAgent />
						<BentoMedia />
					</div>
				</div>
			</section>
		</>
	);
}

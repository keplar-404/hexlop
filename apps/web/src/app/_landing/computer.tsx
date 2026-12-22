import Image from "next/image";

// The cloud computer: watch it work or take control.
export function Computer() {
	return (
		<>
			{/* 7. WATCH IT WORK */}
			<section className="section showcase-outer" id="computer">
				<div className="showcase-card" id="watch">
					<div className="desktop-mock-wrap reveal-up">
						<div className="desktop-halo" aria-hidden="true" />
						<div className="shot-frame">
							<Image
								src="/landing/computer.webp"
								alt="An agent's cloud computer live in Hexlop's side panel, with its steps listed below"
								width={1680}
								height={1880}
								unoptimized
								sizes="(min-width: 1024px) 560px, 100vw"
							/>
						</div>
					</div>

					<div className="showcase-copy">
						<span className="pill-label">COMPUTER</span>
						<h2 className="section-heading">Watch it work</h2>
						<p className="section-sub">
							Every agent works on its own screen of your Linux computer, with
							Chrome, LibreOffice, GIMP and a terminal installed. You see it
							live, right next to the chat.
						</p>
						<ul className="groups-points">
							<li>
								<strong>Take control</strong> in one click for a captcha, a
								sign-in or a 2FA code.
							</li>
							<li>
								<strong>Logins are shared</strong>: sign in once and every agent
								can use it.
							</li>
							<li>
								<strong>Apps and files are shared</strong>: every agent uses the
								same installed apps and a shared folder, plus a root terminal.
							</li>
							<li>
								<strong>It pauses when idle</strong>, and nothing is billed
								while it sleeps.
							</li>
						</ul>
					</div>
				</div>
			</section>
		</>
	);
}

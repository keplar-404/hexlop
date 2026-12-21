import { getSession } from "@/lib/session";
import "./landing.css";
import { LandingEffects } from "./landing-effects";
import { LandingFooter } from "./landing-footer";
import { LandingNav } from "./landing-nav";

// ponytail: placeholder contact address; set the real one before launch.
export const CONTACT = "support@hexlop.example";
export const UPDATED = "December 20, 2026";

// The frame of every policy page: the site's nav and footer around one article.
export async function LegalPage({
	title,
	intro,
	children,
}: {
	title: string;
	intro: string;
	children: React.ReactNode;
}) {
	const signedIn = !!(await getSession());
	return (
		<div className="landing">
			<LandingNav signedIn={signedIn} />
			<main className="legal">
				<div className="container">
					<span className="pill-label">LEGAL</span>
					<h1 className="legal-title">{title}</h1>
					<p className="legal-updated">Last updated {UPDATED}</p>
					<p className="legal-intro">{intro}</p>
					<article className="legal-body">{children}</article>
				</div>
			</main>
			<LandingFooter signedIn={signedIn} />
			<LandingEffects />
		</div>
	);
}

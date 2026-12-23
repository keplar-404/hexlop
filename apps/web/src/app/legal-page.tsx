import { CONTACT } from "@/lib/contact";
import { getSession } from "@/lib/session";
import "./landing.css";
import { LandingEffects } from "./landing-effects";
import { LandingFooter } from "./landing-footer";
import { LandingNav } from "./landing-nav";

export const UPDATED = "December 23, 2026";

export const Mail = () => <a href={`mailto:${CONTACT}`}>{CONTACT}</a>;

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

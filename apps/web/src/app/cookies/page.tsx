import type { Metadata } from "next";
import { CONTACT } from "../landing-footer";
import { LegalPage } from "../legal-page";

export const metadata: Metadata = { title: "Cookie policy · Hexlop" };

export default function CookiesPage() {
	return (
		<LegalPage
			title="Cookie policy"
			intro="Hexlop uses only the cookies and browser storage it needs to work. There are no advertising or tracking cookies."
		>
			<h2>Cookies we use</h2>
			<ul>
				<li>
					<strong>Sign-in cookies:</strong> keep you signed in and protect your
					session. Without them you cannot use your account.
				</li>
				<li>
					<strong>Sidebar state:</strong> remembers whether the sidebar is open
					or closed.
				</li>
			</ul>

			<h2>Browser storage</h2>
			<p>
				To make the app faster, your browser keeps a local copy of things like
				your chat list, agent faces and replays (IndexedDB). It stays on your
				device and is cleared when you clear your browser data.
			</p>

			<h2>Third parties</h2>
			<p>
				If you sign in with Google, Google may set its own cookies during that
				step under its own policy. The home page loads provider logos from
				models.dev and app icons from Simple Icons; these do not set tracking
				cookies for us.
			</p>

			<h2>Your choices</h2>
			<p>
				You can block or delete cookies in your browser settings. Blocking
				sign-in cookies will sign you out and stop the app from working.
			</p>

			<h2>Contact</h2>
			<p>
				Questions: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
			</p>
		</LegalPage>
	);
}

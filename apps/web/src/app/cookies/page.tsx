import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Mail } from "../legal-page";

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
				your chats, agent faces, routines, credit use, color theme and chosen
				model (IndexedDB, local and session storage). It stays on your device.
				Logging out clears the copy of your chats; clearing your browser data
				removes the rest. Our error reporter keeps a short-lived ID in session
				storage, so that if a page breaks it can send the masked replay
				described in our <Link href="/privacy">privacy policy</Link>.
			</p>

			<h2>Third parties</h2>
			<p>
				If you sign in with Google, Google may set its own cookies during that
				step under its own policy. Whop, our payment company, uses its own
				cookies on its checkout page. Logos and icons load from models.dev,
				Simple Icons, unpkg and Composio, which see your IP address when they
				do; they do not set tracking cookies for us.
			</p>

			<h2>Your choices</h2>
			<p>
				You can block or delete cookies in your browser settings. Blocking
				sign-in cookies will sign you out and stop the app from working.
			</p>

			<h2>Contact</h2>
			<p>
				Questions: <Mail />.
			</p>
		</LegalPage>
	);
}

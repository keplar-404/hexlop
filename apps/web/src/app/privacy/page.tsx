import type { Metadata } from "next";
import { CONTACT } from "../landing-footer";
import { LegalPage } from "../legal-page";

export const metadata: Metadata = { title: "Privacy policy · Hexlop" };

export default function PrivacyPage() {
	return (
		<LegalPage
			title="Privacy policy"
			intro="This policy explains what Hexlop collects when you use it, why, who helps us run it, and the choices you have."
		>
			<h2>1. What we collect</h2>
			<ul>
				<li>
					<strong>Account details:</strong> your name, email address and sign-in
					method (email and password, or Google).
				</li>
				<li>
					<strong>Your content:</strong> the messages you send, your agents'
					replies, their names, instructions and memory, files you upload or
					they create, skills you upload, and routines you set up.
				</li>
				<li>
					<strong>Usage and billing:</strong> credits used per model, media and
					computer time, your plan and purchases.
				</li>
				<li>
					<strong>Technical data:</strong> basic request logs and rate-limit
					counters that keep the service secure.
				</li>
			</ul>

			<h2>2. What we do not store</h2>
			<p>
				Passwords and tokens for the apps you connect (Gmail, Slack, GitHub and
				others) and keys for your own MCP servers are held by our connector
				provider, Composio. Hexlop never sees or stores them. Model keys you add
				yourself are stored encrypted and are never shown back to you or anyone
				else.
			</p>

			<h2>3. How we use it</h2>
			<ul>
				<li>
					To run your agents, routines, cloud computer and media requests.
				</li>
				<li>
					To keep each agent's memory and your chat history between visits.
				</li>
				<li>To count credits, apply plan limits and show your usage.</li>
				<li>To prevent abuse and keep the service secure.</li>
			</ul>
			<p>We do not sell your data and we do not use it for advertising.</p>

			<h2>4. Who helps us run Hexlop</h2>
			<p>We share only what each service needs to do its job for you:</p>
			<ul>
				<li>
					<strong>Neon:</strong> database and sign-in.
				</li>
				<li>
					<strong>Cloudflare R2:</strong> file storage.
				</li>
				<li>
					<strong>E2B:</strong> the cloud computers your agents use.
				</li>
				<li>
					<strong>OpenRouter and the model providers you pick</strong> (or your
					own provider keys): your messages are sent to the model that answers
					them.
				</li>
				<li>
					<strong>Composio:</strong> connections to your apps and MCP servers.
				</li>
				<li>
					<strong>Firecrawl:</strong> web search and page reading.
				</li>
				<li>
					<strong>Vercel:</strong> hosting.
				</li>
			</ul>

			<h2>5. How long we keep it</h2>
			<p>
				Your content stays until you delete it. Deleting a chat deletes its
				messages and files. Clearing an agent wipes its history, files and its
				routine runs. When we delete your account at your request, we remove
				your data, except records we must keep by law, such as purchase records.
			</p>

			<h2>6. Your choices</h2>
			<ul>
				<li>View and edit what your agents remember in Settings.</li>
				<li>Disconnect any app or MCP server at any time.</li>
				<li>Delete chats, files, agents and routines.</li>
				<li>
					Ask us for a copy of your data or to delete your account by writing to{" "}
					<a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
				</li>
			</ul>

			<h2>7. Security</h2>
			<p>
				Every request is checked against your session, files are stored under
				your own account, cloud computers sit behind a firewall, and rate limits
				protect every route. No system is perfect; tell us at once if you find a
				problem.
			</p>

			<h2>8. Children</h2>
			<p>Hexlop is not meant for anyone under 16.</p>

			<h2>9. Changes</h2>
			<p>
				If we change this policy in a way that matters, we will tell you in the
				app or by email before it takes effect.
			</p>

			<h2>10. Contact</h2>
			<p>
				Questions about privacy: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
			</p>
		</LegalPage>
	);
}

import { STEP_DAYS } from "@repo/shared/chat-steps";
import type { Metadata } from "next";
import { REPO } from "@/lib/contact";
import { LegalPage, Mail } from "../legal-page";
import { Collected, Helpers, LegalReasons } from "./data";

export const metadata: Metadata = { title: "Privacy policy · Hexlop" };

export default function PrivacyPage() {
	return (
		<LegalPage
			title="Privacy policy"
			intro="In short: we collect only what Hexlop needs to work. We do not sell your data, we do not show ads, and we do not use your data to train AI models. The rest of this page gives the details."
		>
			<h2>1. Who this covers</h2>
			<p>
				This policy covers the Hexlop service we host. Hexlop is also{" "}
				<a href={REPO}>open source</a>: anyone can read the code to check how it
				handles data, or run their own copy. If you use a copy run by someone
				else, they hold your data, not us, and their policy applies.
			</p>

			<h2>2. What we collect and why</h2>
			<Collected />
			<p>
				Do not give your agents secrets or sensitive personal data they do not
				need.
			</p>

			<h2>3. What we never do with your data</h2>
			<ul>
				<li>
					<strong>No AI training.</strong> We do not use your messages, files,
					recordings or anything else you put in Hexlop to train AI models, and
					we do not give them to others for that. When a model runs on our keys,
					we tell OpenRouter to use only providers that do not collect your data
					for training. If you use your own key, your agreement with that
					provider decides.
				</li>
				<li>
					<strong>No selling.</strong> We do not sell or rent your data, or
					share it for advertising.
				</li>
				<li>
					<strong>No ads and no tracking across other sites.</strong>
				</li>
				<li>
					<strong>No reading your chats out of curiosity.</strong> We look at
					your content only when you ask us for help, to investigate abuse or a
					security problem, or when the law requires it.
				</li>
			</ul>

			<h2>4. Passwords and keys</h2>
			<p>
				Sign-ins for the apps you connect (Gmail, Slack, GitHub and others) and
				keys for your own MCP servers are held by our connector provider,
				Composio, not by Hexlop. Model keys you add yourself are stored
				encrypted and are never shown again. Data your agents get from Google
				apps is used only to do what you asked, in line with the{" "}
				<a href="https://developers.google.com/terms/api-services-user-data-policy">
					Google API Services User Data Policy
				</a>
				, including its Limited Use rules.
			</p>

			<h2>5. Where it is kept and who helps us</h2>
			<p>
				Our database and servers are in Singapore. The companies below help us
				run Hexlop. Each gets only what it needs for its job and works under its
				own terms, and some handle data in the United States or other countries.
				Where the law asks for safeguards when data leaves your country, we rely
				on the ones in our agreements with them.
			</p>
			<Helpers />
			<p>
				We may also share data when the law requires it, or with a new owner if
				Hexlop is ever sold or merged. In that case this policy keeps applying
				to your data until you are told about a change.
			</p>

			<h2>6. Our legal reasons (EU, UK and similar laws)</h2>
			<LegalReasons />

			<h2>7. How long we keep it</h2>
			<ul>
				<li>Your content stays until you delete it.</li>
				<li>
					Deleting a chat deletes its messages and files. Clearing an agent
					wipes its history, files and routine runs.
				</li>
				<li>
					The steps behind a reply (the agent's thinking and tool use) are
					deleted after about {STEP_DAYS} days.
				</li>
				<li>
					A meeting's transcript is deleted after about 30 days, or soon after
					you delete the agent; its recording after 7 days. Notes and files the
					agent put in your chat stay with that chat.
				</li>
				<li>
					When you ask us to delete your account, we remove your data within 30
					days, except records the law makes us keep, such as purchases. Backups
					can hold deleted data for a short time until they expire.
				</li>
			</ul>

			<h2>8. Your choices and rights</h2>
			<ul>
				<li>View and edit what your agents remember in Settings.</li>
				<li>Disconnect any app or MCP server at any time.</li>
				<li>Delete chats, files, agents and routines.</li>
				<li>
					Ask us for a copy of your data, to correct it, to delete it, or to
					stop or limit a use of it. Write to <Mail /> from the address you sign
					in with. It is free, and we answer within 30 days.
				</li>
				<li>
					You can complain to your local data protection authority. We never
					treat you worse for using your rights.
				</li>
			</ul>

			<h2>9. Security</h2>
			<p>
				Connections are encrypted, every request is checked against your
				session, and your files are stored under your own account. No system is
				perfect. If a breach puts your data at risk, we will tell you and the
				authorities as the law requires. If you think someone else is in your
				account, use Settings, Account, Log out other devices, and tell us.
			</p>

			<h2>10. Children</h2>
			<p>
				Hexlop is not meant for anyone under 16. If you think a child has given
				us data, write to us and we will delete it.
			</p>

			<h2>11. Changes and contact</h2>
			<p>
				If we change this policy in a way that matters, we will tell you in the
				app or by email before it takes effect. Questions about privacy:{" "}
				<Mail />.
			</p>
		</LegalPage>
	);
}

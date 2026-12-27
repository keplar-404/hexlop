import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Mail } from "../legal-page";
import { BillingTerms } from "./billing";
import { OpenSourceTerms } from "./open-source";

export const metadata: Metadata = { title: "Terms of service · Hexlop" };

export default function TermsPage() {
	return (
		<LegalPage
			title="Terms of service"
			intro="These terms are the agreement between you and Hexlop when you use the service we host. By creating an account you accept them."
		>
			<h2>1. The service</h2>
			<p>
				Hexlop gives you a team of AI agents. They chat with you, remember what
				you tell them, work on a cloud computer, act in apps you connect, run
				routines, join online meetings and make images, video, music and voice.
				You can also talk to them in Telegram and Slack.
			</p>

			<h2>2. Open source</h2>
			<OpenSourceTerms />

			<h2>3. Your account</h2>
			<ul>
				<li>You must be at least 16 and give accurate sign-up details.</li>
				<li>
					If you are too young to make a contract where you live, a parent or
					guardian must agree to these terms and make any purchase.
				</li>
				<li>You are responsible for everything done through your account.</li>
				<li>Keep your Google sign-in safe; tell us if someone else uses it.</li>
			</ul>

			<h2>4. Your agents act for you</h2>
			<p>
				Agents can send messages, change files and use your connected apps. You
				choose how much they may do on their own: Ask mode asks before each
				action, Plan mode only reads, Full mode acts without asking, and routine
				actions wait as drafts for your approval. You are responsible for the
				actions you approve or allow, so check important work before it goes
				out.
			</p>

			<p>
				An agent you send to a meeting records it and writes down what is said.
				It tells everyone so, but you must make sure that you are allowed to
				record them and have their agreement where the law asks for it.
			</p>

			<h2>5. AI output</h2>
			<p>
				Answers come from AI models and can be wrong, out of date or incomplete.
				Do not rely on them for medical, legal, financial or safety decisions
				without checking with a qualified person. Tell people when they are
				dealing with AI where the law asks for it.
			</p>

			<h2>6. Your content</h2>
			<p>
				You own what you put in and, as far as the law allows, what your agents
				make for you. You need the rights to what you upload. You give us only
				the permission we need to run the service: to store your content and
				send it to the services that handle your requests, as described in our{" "}
				<Link href="/privacy">privacy policy</Link>. We do not sell it or use it
				to train AI models.
			</p>

			<h2>7. Plans, credits and payments</h2>
			<BillingTerms />

			<h2>8. Fair use</h2>
			<p>
				Follow our <Link href="/acceptable-use">acceptable use policy</Link>. We
				may limit, pause or close accounts that break it or put the service or
				other people at risk.
			</p>

			<h2>9. Third-party services</h2>
			<p>
				Apps you connect and model providers you choose have their own terms.
				Your use of them through Hexlop also follows those terms. We do not
				control those services.
			</p>

			<h2>10. Availability</h2>
			<p>
				We work to keep Hexlop running, but the service is provided as it is,
				without guarantees that it will always be available or error-free. Keep
				your own copy of work that matters to you.
			</p>

			<h2>11. Limitation of liability</h2>
			<p>
				To the extent the law allows, Hexlop is not liable for indirect or
				consequential losses, or for actions your agents take that you approved
				or allowed. Our total liability is limited to what you paid us in the 12
				months before the claim. If someone makes a claim against us because you
				broke these terms or the law, you cover our reasonable costs. Nothing
				here limits liability or consumer rights that the law does not let us
				limit.
			</p>

			<h2>12. Ending your account</h2>
			<p>
				You can stop using Hexlop at any time and ask us to delete your account
				at <Mail />. We may end or suspend accounts that break these terms.
			</p>

			<h2>13. Changes</h2>
			<p>
				We will tell you before important changes to these terms take effect.
				Using Hexlop after that means you accept them. If one part of these
				terms can't be enforced, the rest still applies.
			</p>

			<h2>14. Contact</h2>
			<p>
				Questions, or something went wrong? Write to <Mail /> first so we can
				try to fix it.
			</p>
		</LegalPage>
	);
}

import { PAID, PLANS } from "@repo/shared/credits";
import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Mail } from "../legal-page";

export const metadata: Metadata = { title: "Terms of service · Hexlop" };

export default function TermsPage() {
	return (
		<LegalPage
			title="Terms of service"
			intro="These terms are the agreement between you and Hexlop when you use the service. By creating an account you accept them."
		>
			<h2>1. The service</h2>
			<p>
				Hexlop gives you a team of AI agents. They chat with you, remember what
				you tell them, work on a cloud computer, act in apps you connect, run
				routines and make images, video, music and voice.
			</p>

			<h2>2. Your account</h2>
			<ul>
				<li>You must be at least 16 and give accurate sign-up details.</li>
				<li>You are responsible for everything done through your account.</li>
				<li>Keep your Google sign-in safe; tell us if someone else uses it.</li>
			</ul>

			<h2>3. Your agents act for you</h2>
			<p>
				Agents can send messages, change files and use your connected apps. You
				choose how much they may do on their own: Ask mode asks before each
				action, Plan mode only reads, Full mode acts without asking, and routine
				actions wait as drafts for your approval. You are responsible for the
				actions you approve or allow, so check important work before it goes
				out.
			</p>

			<h2>4. AI output</h2>
			<p>
				Answers come from AI models and can be wrong, out of date or incomplete.
				Do not rely on them for medical, legal, financial or safety decisions
				without checking with a qualified person.
			</p>

			<h2>5. Your content</h2>
			<p>
				You own what you put in and what your agents make for you. You give us
				the permission we need to store it and to send it to the services that
				run your requests, as described in our{" "}
				<Link href="/privacy">privacy policy</Link>.
			</p>

			<h2>6. Plans, credits and payments</h2>
			<ul>
				<li>
					Using agents needs a paid plan or bought credits; there is no free
					plan. Each includes credits every month; prices are before tax:{" "}
					{PAID.map((p) => `${PLANS[p].name} $${PLANS[p].price}`).join(", ")}.
				</li>
				<li>
					Plan credits refill every month and do not roll over. Bought credit
					packs do not expire and are used after your plan's credits.
				</li>
				<li>
					With a plan, chat on your own model keys costs no credits; the cloud
					computer and media always use credits.
				</li>
				<li>
					When you run out, agents stop until your credits refill or you add
					more.
				</li>
				<li>
					Payments are processed by Whop. Paid plans renew automatically every
					30 days until you cancel.
				</li>
				<li>
					Upgrades apply at once: you pay the new plan's full price and a new
					monthly billing period starts that day. Your new plan's credits are
					added to the credits left from your old plan, and all of them expire
					at the end of the new period. Your old plan ends when the payment goes
					through. Payments for the old plan are not refunded.
				</li>
				<li>
					Plans can't be downgraded. You can cancel at any time; your plan and
					its credits stay until the end of the billing period, then your plan
					ends. Payments already made are not refunded.
				</li>
				<li>
					Credit packs and plan payments are not refundable once their credits
					have been used. If a payment is refunded or charged back, its credits
					are taken back, and credits you already used become a negative balance
					that must be paid before agents run again. Accounts with a chargeback
					can't make new purchases.
				</li>
				<li>
					If a renewal payment fails, your plan ends until a payment goes
					through.
				</li>
				<li>
					Billing problem? Write to <Mail />. Nothing here takes away refund
					rights the law gives you.
				</li>
			</ul>

			<h2>7. Fair use</h2>
			<p>
				Follow our <Link href="/acceptable-use">acceptable use policy</Link>. We
				may limit, pause or close accounts that break it or put the service or
				other people at risk.
			</p>

			<h2>8. Third-party services</h2>
			<p>
				Apps you connect and model providers you choose have their own terms.
				Your use of them through Hexlop also follows those terms.
			</p>

			<h2>9. Availability</h2>
			<p>
				We work to keep Hexlop running, but the service is provided as it is,
				without guarantees that it will always be available or error-free.
			</p>

			<h2>10. Limitation of liability</h2>
			<p>
				To the extent the law allows, Hexlop is not liable for indirect or
				consequential losses, or for actions your agents take that you approved
				or allowed. Our total liability is limited to what you paid us in the 12
				months before the claim.
			</p>

			<h2>11. Ending your account</h2>
			<p>
				You can stop using Hexlop at any time and ask us to delete your account
				at <Mail />. We may end or suspend accounts that break these terms.
			</p>

			<h2>12. Changes</h2>
			<p>
				We will tell you before important changes to these terms take effect.
				Using Hexlop after that means you accept them.
			</p>

			<h2>13. Contact</h2>
			<p>
				Questions about these terms: <Mail />.
			</p>
		</LegalPage>
	);
}

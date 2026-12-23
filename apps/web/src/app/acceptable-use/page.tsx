import type { Metadata } from "next";
import { LegalPage, Mail } from "../legal-page";

export const metadata: Metadata = { title: "Acceptable use · Hexlop" };

export default function AcceptableUsePage() {
	return (
		<LegalPage
			title="Acceptable use policy"
			intro="Your agents can browse, send messages and run code. This policy sets out what they, and you, must not use Hexlop for."
		>
			<h2>Do not use Hexlop to</h2>
			<ul>
				<li>Break the law or help someone else break it.</li>
				<li>
					Send spam, bulk unsolicited messages or misleading messages in someone
					else's name.
				</li>
				<li>
					Harass, threaten, defraud or impersonate people, or collect their
					personal data without permission.
				</li>
				<li>
					Access accounts, systems or data you are not allowed to, or get around
					security, captchas or rate limits on other sites.
				</li>
				<li>
					Spread malware, run attacks or mine cryptocurrency on the cloud
					computer.
				</li>
				<li>
					Create sexual content involving minors, or content that promotes
					violence or hate.
				</li>
				<li>
					Infringe copyright or other rights, including in images, video and
					music you generate.
				</li>
				<li>
					Overload or disrupt Hexlop, or resell it without our written
					permission.
				</li>
			</ul>

			<h2>Connected apps and websites</h2>
			<p>
				When your agents use Gmail, Slack, GitHub or any website, they must
				follow that service's own rules. You are responsible for what they do
				there on your behalf.
			</p>

			<h2>What happens if this policy is broken</h2>
			<p>
				We may stop a running task, pause the cloud computer, remove content, or
				limit, suspend or close the account. Where the law requires it, we may
				report illegal activity.
			</p>

			<h2>Report a problem</h2>
			<p>
				Seen something that breaks this policy, or a security problem? Write to{" "}
				<Mail />. Think we limited your account by mistake? Write to the same
				address.
			</p>
		</LegalPage>
	);
}

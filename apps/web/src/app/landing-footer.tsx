import Image from "next/image";
import Link from "next/link";

// Every link goes somewhere real: a section of the home page, the app, or a policy page.
export function LandingFooter({ signedIn }: { signedIn: boolean }) {
	const start = signedIn ? "/dashboard" : "/login";
	const menus = [
		{
			title: "Product",
			links: [
				["Agents", "/#agents"],
				["Groups", "/#groups"],
				["Cloud computer", "/#computer"],
				["Routines", "/#routines"],
				["Pricing", "/#pricing"],
			],
		},
		{
			title: "Features",
			links: [
				["Memory per agent", "/#features"],
				["Apps and MCP servers", "/#features"],
				["Images, video and voice", "/#routines"],
				["Approvals and modes", "/#control"],
				["About 50 model providers", "/#models"],
			],
		},
		{
			title: "Get started",
			links: [
				[signedIn ? "Open dashboard" : "Create your team", start],
				["How it works", "/#how-it-works"],
				["Watch demo", "/#watch"],
				["Supported models", "/#models"],
				["FAQ", "/#faq"],
			],
		},
		{
			title: "Legal",
			links: [
				["Privacy policy", "/privacy"],
				["Terms of service", "/terms"],
				["Acceptable use", "/acceptable-use"],
				["Cookie policy", "/cookies"],
				["Contact", `mailto:${CONTACT}`],
			],
		},
	];
	return (
		<footer className="footer">
			<div className="container">
				<div className="footer-grid">
					<div className="footer-brand">
						<Link href="/" className="brand">
							<Image
								src="/icon.png"
								alt=""
								width={26}
								height={26}
								className="brand-mark"
							/>
							<span className="brand-name">Hexlop</span>
						</Link>
						<p className="footer-tagline">
							A personal team of AI agents. Each one remembers you, works on its
							own Linux desktop and acts in your apps.
						</p>
						<p className="footer-meta">
							Free plan with 1,000 credits a month. No card needed.
						</p>
					</div>
					{menus.map((m) => (
						<nav key={m.title} className="footer-col" aria-label={m.title}>
							<h3>{m.title}</h3>
							<ul>
								{m.links.map(([label, href]) => (
									<li key={label}>
										<Link href={href}>{label}</Link>
									</li>
								))}
							</ul>
						</nav>
					))}
				</div>

				<p className="footer-wordmark" aria-hidden="true">
					Hexlop
				</p>
				<div className="footer-bottom">
					<span>© 2026 Hexlop. All rights reserved.</span>
					<span className="footer-bottom-links">
						<Link href="/privacy">Privacy</Link>
						<Link href="/terms">Terms</Link>
						<Link href="/cookies">Cookies</Link>
					</span>
				</div>
			</div>
		</footer>
	);
}

// ponytail: placeholder contact address; set the real one before launch.
export const CONTACT = "support@hexlop.example";

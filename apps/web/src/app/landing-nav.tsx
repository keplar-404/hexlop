import { HOME } from "@repo/shared/paths";
import Image from "next/image";
import Link from "next/link";

// Shared by the home page and the policy pages. Links use /#… so they work from both.
export function LandingNav({ signedIn }: { signedIn: boolean }) {
	const start = signedIn ? HOME : "/login";
	return (
		<header className="nav-wrap">
			{/* Inline: the CSS build drops backdrop-filter from landing.css. */}
			<nav
				className="nav-pill"
				aria-label="Main navigation"
				style={{
					backdropFilter: "blur(18px) saturate(160%)",
					WebkitBackdropFilter: "blur(18px) saturate(160%)",
				}}
			>
				<Link href="/" className="brand">
					<Image
						src="/icon.png"
						alt=""
						width={26}
						height={26}
						className="brand-mark"
					/>
					<span className="brand-name">Hexlop</span>
					<span className="brand-badge">Alpha</span>
				</Link>
				<ul className="nav-links">
					<li>
						<a href="/#agents">Agents</a>
					</li>
					<li>
						<a href="/#groups">Groups</a>
					</li>
					<li>
						<a href="/#computer">Computer</a>
					</li>
					<li>
						<a href="/#pricing">Pricing</a>
					</li>
					<li>
						<a href="/#faq">FAQ</a>
					</li>
				</ul>
				<div className="nav-actions">
					{!signedIn && (
						<Link href={start} className="btn btn-ghost">
							Log in
						</Link>
					)}
					<Link href={start} className="btn btn-orange nav-cta">
						{signedIn ? "Dashboard" : "Get started"}
						<svg
							aria-hidden="true"
							width="14"
							height="14"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth="2"
							strokeLinecap="round"
							strokeLinejoin="round"
						>
							<path d="M5 12h14M13 6l6 6-6 6" />
						</svg>
					</Link>
				</div>
			</nav>
		</header>
	);
}

import { PACK, PLANS } from "@repo/shared/credits";
import { AtSign, AudioLines, Brain, KeyRound, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getSession } from "@/lib/session";
import "./landing.css";
import { DemoVideo } from "./landing-demo";
import { LandingEffects } from "./landing-effects";
import { Face } from "./landing-face";
import { LandingFooter } from "./landing-footer";
import { LandingNav } from "./landing-nav";

export const metadata: Metadata = {
	title: "Hexlop — Hire a team of AI agents that never logs off",
	description:
		"Named AI agents with their own memory and their own cloud computer. They use your apps, run on a schedule, and wait for your OK.",
};

// The landing page, from the design in docs (design.html). Styles: landing.css, script: landing-effects.tsx.
// Logos from models.dev, like the model picker.
const PROVIDERS = [
	["openrouter", "OpenRouter"],
	["anthropic", "Anthropic"],
	["openai", "OpenAI"],
	["google", "Google"],
	["deepseek", "DeepSeek"],
	["mistral", "Mistral"],
	["xai", "xAI"],
	["meta", "Meta"],
	["moonshotai", "Moonshot"],
	["alibaba", "Qwen"],
	["groq", "Groq"],
	["perplexity", "Perplexity"],
] as const;
const APPS = [
	["gmail", "Gmail"],
	["airtable", "Airtable"],
	["googlesheets", "Google Sheets"],
	["notion", "Notion"],
	["github", "GitHub"],
	["googlecalendar", "Google Calendar"],
	["hubspot", "HubSpot"],
	["stripe", "Stripe"],
] as const;
// Same lines as Settings > Plan & usage.
const FEATURES = [
	"Unlimited agents and groups",
	"Routines on a schedule or app events",
	"Your own cloud computer",
	"Images, video, music and voice",
	"Skills and your own MCP servers",
	"About 50 model providers",
];
const PERKS = {
	basic: "Try every feature",
	standard: "For daily work with agents and the computer",
	premium: "For heavy computer and media use",
};
// Real limits from the product (PROJECT.md); keep in step when they change.
const STATS = [
	["1,800+", "apps to connect"],
	["~50", "model providers"],
	["1,000", "free credits every month"],
	["24/7", "agents that work while you sleep"],
];
// Only what the other sections don't already show.
const MORE = [
	[
		Brain,
		"Memory per agent",
		"Each agent keeps its own notes about you. You can read and edit them.",
	],
	[
		AtSign,
		"Ask your other agents",
		"Type @name and another agent joins the chat to help.",
	],
	[
		Sparkles,
		"Skills",
		"Upload a skill once. Any agent can follow it, or you call it with /.",
	],
	[
		AudioLines,
		"Media and voice",
		"Images, video, music and speech. Type by voice, hear replies read aloud.",
	],
	[
		KeyRound,
		"Your own keys",
		"Chat on your own provider keys and it costs no credits.",
	],
] as const;
export default async function Home() {
	const signedIn = !!(await getSession());
	const start = signedIn ? "/dashboard" : "/login";
	return (
		<div className="landing">
			<LandingNav signedIn={signedIn} />

			<main>
				{/* 2. HERO */}
				<section className="hero-outer" aria-label="Introduction">
					<div className="curtain-card hero-card">
						<canvas
							className="curtain-canvas"
							data-curtain="hero"
							role="img"
							aria-label="Warm grainy vertical orange light curtain fading into black"
						></canvas>
						<div className="curtain-reveal">
							<div className="hero-pill reveal-up" data-delay="100">
								<span className="hero-pill-dot" aria-hidden="true"></span>
								Your own AI team, working while you're away
							</div>
							<h1 className="hero-h1 reveal-up" data-delay="180">
								<span>Hire a team of AI agents</span>
								<span>that never logs off</span>
							</h1>
							<p className="hero-sub reveal-up" data-delay="280">
								Named agents with their own memory and their own cloud computer.
								They use your apps, run on a schedule, and wait for your OK
								before anything important.
							</p>
							<div className="hero-ctas reveal-up" data-delay="360">
								<Link href={start} className="btn btn-white">
									Get started free
								</Link>
								<DemoVideo />
							</div>
							<p className="hero-micro reveal-up" data-delay="420">
								Free plan · 1,000 credits a month · no card
							</p>
						</div>
					</div>

					{/* The real app: an agent's chat with its routines (demo data). */}
					<div className="hero-app-wrap hero-app-reveal" id="hero-app">
						<div className="shot-frame">
							<Image
								src="/landing/app.webp"
								alt="Hexlop: an agent's chat, with its routines in the side panel"
								width={3200}
								height={1880}
								unoptimized
								priority
								sizes="(min-width: 1100px) 1060px, 100vw"
							/>
						</div>
					</div>
				</section>

				{/* 3. MODELS */}
				<section
					className="trust-strip"
					id="models"
					aria-label="Supported AI models"
				>
					<div className="container">
						<p className="trust-title">Works with the models you already use</p>
						<div className="logo-marquee">
							<div className="logo-track">
								{/* Drawn twice for a seamless loop; the copy is hidden from screen readers. */}
								{["a", "b"].flatMap((copy) =>
									PROVIDERS.map(([slug, name]) => (
										<span
											className="logo-chip"
											key={`${copy}-${slug}`}
											aria-hidden={copy === "b"}
										>
											{/* biome-ignore lint/performance/noImgElement: tiny remote provider mark, like the model picker */}
											<img
												src={`https://models.dev/logos/${slug}.svg`}
												alt=""
												width={20}
												height={20}
											/>
											{name}
										</span>
									)),
								)}
							</div>
						</div>
						<p className="trust-note">
							About 50 providers, or bring your own API key.
						</p>
					</div>
				</section>

				{/* 4. GIVE EACH AGENT A JOB */}
				<section className="section" id="agents">
					<div className="container">
						<div className="section-header-center">
							<span className="pill-label">AGENTS</span>
							<h2 className="section-heading">Give each agent a job</h2>
							<p className="section-sub">
								Pick a template or describe your own. Every agent gets a name, a
								face, a temperament, and memory of everything you've worked on
								together.
							</p>
						</div>

						<div className="jobs-grid">
							{/* 1. Inbox Manager (Blue light bulb) */}
							<article className="job-card reveal-up">
								<div className="agent-face-wrap agent-bob">
									<Face shape="lightbulb" color="#4cb3ff" size={56} live />
								</div>
								<h3 className="job-name">Inbox Manager</h3>
								<p className="job-desc">
									Triage, drafts, and flags before your morning coffee.
								</p>
							</article>

							{/* 2. SEO Wizard (Yellow wizard hat) */}
							<article className="job-card reveal-up">
								<div className="agent-face-wrap agent-bob">
									<Face shape="witch-hat" color="#f5b83d" size={56} live />
								</div>
								<h3 className="job-name">SEO Wizard</h3>
								<p className="job-desc">
									Keywords, briefs, and publish-ready drafts.
								</p>
							</article>

							{/* 3. Researcher (Green magnifier) */}
							<article className="job-card reveal-up">
								<div className="agent-face-wrap agent-bob">
									<Face shape="magnifier" color="#3dd9a4" size={56} live />
								</div>
								<h3 className="job-name">Researcher</h3>
								<p className="job-desc">
									Deep dives with sources, in a doc you can share.
								</p>
							</article>

							{/* 4. Sales Outreach (Orange gamepad) */}
							<article className="job-card reveal-up">
								<div className="agent-face-wrap agent-bob">
									<Face shape="controller" color="#ff7a1a" size={56} live />
								</div>
								<h3 className="job-name">Sales Outreach</h3>
								<p className="job-desc">
									Finds leads, personalises, and books the call.
								</p>
							</article>

							{/* 5. Content Writer (Pink rocket) */}
							<article className="job-card reveal-up">
								<div className="agent-face-wrap agent-bob">
									<Face shape="rocket" color="#ff6b8a" size={56} live />
								</div>
								<h3 className="job-name">Content Writer</h3>
								<p className="job-desc">
									Posts, newsletters, and threads in your voice.
								</p>
							</article>

							{/* 6. Calendar Assistant (Green mug) */}
							<article className="job-card reveal-up">
								<div className="agent-face-wrap agent-bob">
									<Face shape="mug" color="#3dd9a4" size={56} live />
								</div>
								<h3 className="job-name">Calendar Assistant</h3>
								<p className="job-desc">
									Scheduling, reminders, and follow-ups.
								</p>
							</article>

							{/* 7. Bug Triage (Purple speech bubble) */}
							<article className="job-card reveal-up">
								<div className="agent-face-wrap agent-bob">
									<Face shape="chat" color="#8b7cf6" size={56} live />
								</div>
								<h3 className="job-name">Bug Triage</h3>
								<p className="job-desc">
									Reproduces, isolates, and hands you a fix.
								</p>
							</article>

							{/* 8. Chief of Staff (White ghost) */}
							<article className="job-card reveal-up">
								<div className="agent-face-wrap agent-bob">
									<Face shape="ghost" color="#e5e5e5" size={56} live />
								</div>
								<h3 className="job-name">Chief of Staff</h3>
								<p className="job-desc">
									Your second brain for everything in between.
								</p>
							</article>
						</div>

						<p className="jobs-caption">
							Name an agent and it takes the role, no setup. Add your own
							instructions anytime.
						</p>
					</div>
				</section>

				{/* 5. AGENTS THAT GET WORK DONE (BENTO) */}
				<section className="section" id="routines">
					<div className="container">
						<div className="section-header-center">
							<span className="pill-label">AGENTS THAT GET WORK DONE</span>
							<h2 className="section-heading">
								They don't answer questions.
								<br />
								They finish the work.
							</h2>
						</div>

						<div className="bento-grid">
							{/* Card 1: Works in your apps */}
							<article className="bento-card">
								<div className="bento-visual">
									<div className="apps-grid">
										<div className="app-tile" title="Gmail">
											<svg
												aria-hidden="true"
												width="20"
												height="20"
												viewBox="0 0 24 24"
												fill="none"
												stroke="#fafafa"
												strokeWidth="1.75"
												strokeLinecap="round"
												strokeLinejoin="round"
											>
												<rect x="3" y="5" width="18" height="14" rx="2" />
												<polyline points="3 7 12 13 21 7" />
											</svg>
										</div>
										<div className="app-tile" title="Slack">
											<svg
												aria-hidden="true"
												width="20"
												height="20"
												viewBox="0 0 24 24"
												fill="none"
												stroke="#fafafa"
												strokeWidth="1.75"
												strokeLinecap="round"
												strokeLinejoin="round"
											>
												<line x1="8" y1="3" x2="8" y2="21" />
												<line x1="16" y1="3" x2="16" y2="21" />
												<line x1="3" y1="8" x2="21" y2="8" />
												<line x1="3" y1="16" x2="21" y2="16" />
											</svg>
										</div>
										<div className="app-tile" title="Sheets">
											<svg
												aria-hidden="true"
												width="20"
												height="20"
												viewBox="0 0 24 24"
												fill="none"
												stroke="#fafafa"
												strokeWidth="1.75"
												strokeLinecap="round"
												strokeLinejoin="round"
											>
												<rect x="3" y="3" width="18" height="18" rx="2" />
												<line x1="3" y1="9" x2="21" y2="9" />
												<line x1="9" y1="9" x2="9" y2="21" />
											</svg>
										</div>
										<div className="app-tile" title="Notion">
											<svg
												aria-hidden="true"
												width="20"
												height="20"
												viewBox="0 0 24 24"
												fill="none"
												stroke="#fafafa"
												strokeWidth="1.75"
												strokeLinecap="round"
												strokeLinejoin="round"
											>
												<rect x="4" y="4" width="16" height="16" rx="2" />
												<path d="M9 16V8l6 8V8" />
											</svg>
										</div>
										<div className="app-tile" title="GitHub">
											<svg
												aria-hidden="true"
												width="20"
												height="20"
												viewBox="0 0 24 24"
												fill="none"
												stroke="#fafafa"
												strokeWidth="1.75"
												strokeLinecap="round"
												strokeLinejoin="round"
											>
												<circle cx="12" cy="12" r="9" />
												<path d="M9 16c0-2 1-3 3-3s3 1 3 3" />
												<circle cx="9.5" cy="10" r="1" />
												<circle cx="14.5" cy="10" r="1" />
											</svg>
										</div>
										<div className="app-tile" title="Calendar">
											<svg
												aria-hidden="true"
												width="20"
												height="20"
												viewBox="0 0 24 24"
												fill="none"
												stroke="#fafafa"
												strokeWidth="1.75"
												strokeLinecap="round"
												strokeLinejoin="round"
											>
												<rect x="3" y="5" width="18" height="16" rx="2" />
												<line x1="3" y1="10" x2="21" y2="10" />
												<line x1="8" y1="3" x2="8" y2="7" />
												<line x1="16" y1="3" x2="16" y2="7" />
											</svg>
										</div>
									</div>
								</div>
								<h3 className="bento-title">Works in your apps</h3>
								<p className="bento-desc">
									Gmail, Slack, Sheets, Notion, GitHub, Calendar and 1,000+
									more, through secure connections. Your passwords never touch
									Hexlop.
								</p>
							</article>

							{/* Card 2: Every agent has its own computer */}
							<article className="bento-card">
								<div className="bento-visual" style={{ padding: "12px" }}>
									<div className="bento-linux">
										<div className="bento-linux-top">
											<span>Hexlop Linux</span>
											<span>Chrome · LibreOffice</span>
										</div>
										<div className="bento-linux-win">
											<div className="bento-chrome-bar">
												<span className="bento-chrome-url">
													news.ycombinator.com
												</span>
											</div>
											<div className="bento-chrome-body">
												<div
													className="bento-skeleton"
													style={{ width: "62%" }}
												></div>
												<div
													className="bento-skeleton"
													style={{ width: "88%" }}
												></div>
												<div
													className="bento-skeleton"
													style={{ width: "45%", background: "var(--accent)" }}
												></div>
											</div>
										</div>
									</div>
								</div>
								<h3 className="bento-title">
									Every agent has its own computer
								</h3>
								<p className="bento-desc">
									A real Linux desktop with Chrome. They browse, write code,
									fill forms, and use LibreOffice.
								</p>
							</article>

							{/* Card 3: Remembers you */}
							<article className="bento-card">
								<div className="bento-visual">
									<div className="memory-card">
										<div className="memory-head">
											<span>Agent memory</span>
											<span
												style={{ color: "var(--ink-muted)", fontWeight: "400" }}
											>
												Editable
											</span>
										</div>
										<div className="memory-item">
											Prefers short, direct replies
										</div>
										<div className="memory-item">Q2 launch target: May 14</div>
										<div className="memory-item">
											Nora is primary renewal contact
										</div>
									</div>
								</div>
								<h3 className="bento-title">Remembers you</h3>
								<p className="bento-desc">
									Each agent keeps its own memory of your projects, people, and
									preferences. Read and edit it anytime.
								</p>
							</article>

							{/* Card 4: Takes initiative */}
							<article className="bento-card">
								<div className="bento-visual">
									<div className="routine-card">
										<div className="routine-top">
											<span style={{ fontSize: "12px", fontWeight: "600" }}>
												Routines
											</span>
											<span className="routine-badge">Active</span>
										</div>
										<div className="routine-row">
											Every weekday · 08:00
											<span>Schedule</span>
										</div>
										<div className="routine-row">
											New email in Gmail → run
											<span>Trigger</span>
										</div>
									</div>
								</div>
								<h3 className="bento-title">Takes initiative</h3>
								<p className="bento-desc">
									Routines on a schedule (daily, weekdays, weekly, monthly) or
									when something happens in an app.
								</p>
							</article>

							{/* Card 5: Makes things */}
							<article className="bento-card">
								<div className="bento-visual">
									<div className="media-grid">
										<div className="media-tile">
											<div className="media-icon">
												<svg
													aria-hidden="true"
													width="16"
													height="16"
													viewBox="0 0 24 24"
													fill="none"
													stroke="#fafafa"
													strokeWidth="1.75"
													strokeLinecap="round"
													strokeLinejoin="round"
												>
													<rect x="3" y="4" width="18" height="16" rx="2" />
													<circle cx="8.5" cy="9.5" r="1.5" />
													<polyline points="21 16 16 11 5 20" />
												</svg>
											</div>
											<div>
												<div className="media-label">Image</div>
												<div className="media-sub">16:9 · 1:1</div>
											</div>
										</div>
										<div className="media-tile">
											<div className="media-icon">
												<svg
													aria-hidden="true"
													width="16"
													height="16"
													viewBox="0 0 24 24"
													fill="none"
													stroke="#fafafa"
													strokeWidth="1.75"
													strokeLinecap="round"
													strokeLinejoin="round"
												>
													<polygon points="6 4 20 12 6 20 6 4" />
												</svg>
											</div>
											<div>
												<div className="media-label">Video</div>
												<div className="media-sub">00:18 clip</div>
											</div>
										</div>
										<div className="media-tile">
											<div className="media-icon">
												<svg
													aria-hidden="true"
													width="16"
													height="16"
													viewBox="0 0 24 24"
													fill="none"
													stroke="#fafafa"
													strokeWidth="1.75"
													strokeLinecap="round"
													strokeLinejoin="round"
												>
													<path d="M4 12h2M9 7v10M14 4v16M19 9v6" />
												</svg>
											</div>
											<div>
												<div className="media-label">Music</div>
												<div className="media-sub">Voice · audio</div>
											</div>
										</div>
										<div className="media-tile">
											<div className="media-icon">
												<svg
													aria-hidden="true"
													width="16"
													height="16"
													viewBox="0 0 24 24"
													fill="none"
													stroke="#fafafa"
													strokeWidth="1.75"
													strokeLinecap="round"
													strokeLinejoin="round"
												>
													<path d="M6 3h9l5 5v13H6V3Z" />
													<polyline points="15 3 15 8 20 8" />
												</svg>
											</div>
											<div>
												<div className="media-label">Docs</div>
												<div className="media-sub">Shareable</div>
											</div>
										</div>
									</div>
								</div>
								<h3 className="bento-title">Makes things</h3>
								<p className="bento-desc">
									Images in mixed aspect ratios, video, music, voice, and
									documents, ready to share or download.
								</p>
							</article>

							{/* Card 6: Follows your playbook */}
							<article className="bento-card">
								<div className="bento-visual">
									<div className="playbook-card">
										<div className="playbook-line">
											<span>/skills/onboarding/</span>
										</div>
										<div
											className="playbook-line"
											style={{ paddingLeft: "12px" }}
										>
											<span>SKILL.md</span>
											<span className="playbook-tag">Loaded</span>
										</div>
										<div
											className="playbook-line"
											style={{ paddingLeft: "12px" }}
										>
											<span>mcp-crm-server</span>
											<span className="playbook-tag">MCP</span>
										</div>
									</div>
								</div>
								<h3 className="bento-title">Follows your playbook</h3>
								<p className="bento-desc">
									Upload skills (a folder with SKILL.md) and plug in your own
									MCP servers.
								</p>
							</article>
						</div>
					</div>
				</section>

				{/* 6. AGENT GROUPS */}
				<section className="section" id="groups">
					<div className="container">
						<div className="groups-split">
							<div>
								<span className="pill-label">AGENT GROUPS</span>
								<h2 className="groups-heading">
									Build a team for every project
								</h2>
								<p className="section-sub">
									Create a group, name it and pick up to 10 agents. Your Admin
									agent hosts every group.
								</p>
								<ul className="groups-points">
									<li>
										<strong>@mention one agent</strong> and it answers right in
										the group.
									</li>
									<li>
										<strong>@everyone</strong>, or several names, and the Admin
										shares out the work.
									</li>
									<li>
										<strong>Every reply</strong> carries the face of the agent
										who wrote it.
									</li>
									<li>
										<strong>Groups run routines</strong> too, acting as the
										whole team.
									</li>
								</ul>
							</div>
							<div className="groups-shots reveal-up">
								<Image
									className="groups-chat"
									src="/landing/group-chat.webp"
									alt="A group chat in Hexlop, with groups and agents in the sidebar"
									width={2880}
									height={1720}
									unoptimized
									sizes="(min-width: 1024px) 620px, 100vw"
								/>
								<Image
									className="groups-new"
									src="/landing/group-new.webp"
									alt="The New group dialog: a name and the agents to add"
									width={1984}
									height={2002}
									unoptimized
									sizes="280px"
								/>
							</div>
						</div>
					</div>
				</section>

				{/* 7. WATCH IT WORK */}
				<section className="section showcase-outer" id="computer">
					<div className="showcase-card" id="watch">
						<div className="desktop-mock-wrap reveal-up">
							<div className="desktop-halo" aria-hidden="true" />
							<div className="shot-frame">
								<Image
									src="/landing/computer.webp"
									alt="An agent's cloud computer live in Hexlop's side panel, with its steps listed below"
									width={1680}
									height={1880}
									unoptimized
									sizes="(min-width: 1024px) 560px, 100vw"
								/>
							</div>
						</div>

						<div className="showcase-copy">
							<span className="pill-label">COMPUTER</span>
							<h2 className="section-heading">Watch it work</h2>
							<p className="section-sub">
								Every agent works on its own Linux desktop with Chrome and
								LibreOffice. You see its screen live, right next to the chat.
							</p>
							<ul className="groups-points">
								<li>
									<strong>Take control</strong> in one click for a captcha, a
									sign-in or a 2FA code.
								</li>
								<li>
									<strong>Logins are shared</strong>: sign in once and every
									agent can use it.
								</li>
								<li>
									<strong>Up to 4 agent desktops</strong> run at once, plus a
									root terminal on your computer.
								</li>
								<li>
									<strong>It pauses when idle</strong>, and nothing is billed
									while it sleeps.
								</li>
							</ul>
						</div>
					</div>
				</section>

				{/* 8. YOU STAY IN CONTROL */}
				<section className="section" id="control">
					<div className="container">
						<span className="pill-label">YOU STAY IN CONTROL</span>
						<h2 className="section-heading">Always on, never out of control</h2>

						<div className="control-list">
							<div className="control-row">
								<div className="control-icon">
									<svg
										aria-hidden="true"
										width="16"
										height="16"
										viewBox="0 0 24 24"
										fill="none"
										stroke="currentColor"
										strokeWidth="1.75"
										strokeLinecap="round"
										strokeLinejoin="round"
									>
										<line x1="4" y1="7" x2="20" y2="7" />
										<circle cx="9" cy="7" r="2" />
										<line x1="4" y1="17" x2="20" y2="17" />
										<circle cx="15" cy="17" r="2" />
									</svg>
								</div>
								<h3 className="control-title">Three modes</h3>
								<p className="control-desc">
									Ask (asks before each action) · Plan (reads only) · Full (runs
									on its own).
								</p>
							</div>

							<div className="control-row">
								<div className="control-icon">
									<svg
										aria-hidden="true"
										width="16"
										height="16"
										viewBox="0 0 24 24"
										fill="none"
										stroke="currentColor"
										strokeWidth="1.75"
										strokeLinecap="round"
										strokeLinejoin="round"
									>
										<circle cx="12" cy="12" r="9" />
										<polyline points="12 7 12 12 15 14" />
									</svg>
								</div>
								<h3 className="control-title">Approvals that wait for you</h3>
								<p className="control-desc">
									Routine actions arrive as drafts; Approve / Reject; they wait
									up to 7 days.
								</p>
							</div>

							<div className="control-row">
								<div className="control-icon">
									<svg
										aria-hidden="true"
										width="16"
										height="16"
										viewBox="0 0 24 24"
										fill="none"
										stroke="currentColor"
										strokeWidth="1.75"
										strokeLinecap="round"
										strokeLinejoin="round"
									>
										<rect x="5" y="11" width="14" height="10" rx="2" />
										<path d="M8 11V7a4 4 0 0 1 8 0v4" />
									</svg>
								</div>
								<h3 className="control-title">Private by design</h3>
								<p className="control-desc">
									App sign-ins and keys are held by the connector, never stored
									by Hexlop; your files are scoped to you.
								</p>
							</div>
						</div>
					</div>
				</section>

				{/* 9. HOW IT WORKS */}
				<section className="section" id="how-it-works">
					<div className="container">
						<div className="section-header-center">
							<span className="pill-label">HOW IT WORKS</span>
							<h2 className="section-heading">
								From first agent to a running team
							</h2>
							<p className="section-sub">
								Four steps. Each takes a minute or two.
							</p>
						</div>
						<ol className="how-grid">
							<li className="how-card reveal-up">
								<div className="how-visual">
									<div className="how-hire">
										<Face shape="controller" color="#ff7a1a" size={30} />
										<span>Hire new teammate</span>
										<kbd>Ctrl K</kbd>
									</div>
									<div className="how-faces">
										<Face shape="witch-hat" color="#f5b83d" size={34} />
										<Face shape="magnifier" color="#3dd9a4" size={34} />
										<Face shape="rocket" color="#ff6b8a" size={34} />
										<Face shape="lightbulb" color="#4cb3ff" size={34} />
									</div>
								</div>
								<span className="how-num">01</span>
								<h3 className="step-title">Hire an agent</h3>
								<p className="step-desc">
									Give it a name and a face. The name is its role: call it "SEO
									Wizard" and it works like one.
								</p>
							</li>
							<li className="how-card reveal-up">
								<div className="how-visual">
									<div className="how-apps">
										{APPS.map(([slug, name]) => (
											<span key={slug} className="how-app" title={name}>
												{/* biome-ignore lint/performance/noImgElement: tiny remote brand mark */}
												<img
													src={`https://cdn.simpleicons.org/${slug}/ffffff`}
													alt={name}
													width={18}
													height={18}
												/>
											</span>
										))}
									</div>
								</div>
								<span className="how-num">02</span>
								<h3 className="step-title">Connect your apps</h3>
								<p className="step-desc">
									Sign in once. Your passwords and keys stay with the connector,
									never with Hexlop.
								</p>
							</li>
							<li className="how-card reveal-up">
								<div className="how-visual">
									<div className="how-rows">
										<div className="routine-row">
											Every weekday · 08:00<span>Schedule</span>
										</div>
										<div className="routine-row">
											New email in Gmail<span>App event</span>
										</div>
									</div>
								</div>
								<span className="how-num">03</span>
								<h3 className="step-title">Set a routine</h3>
								<p className="step-desc">
									On a schedule, or when something happens in one of your apps.
								</p>
							</li>
							<li className="how-card reveal-up">
								<div className="how-visual">
									<div className="how-approve">
										<p>Send 2 follow-ups to Globex?</p>
										<div>
											<span className="btn btn-secondary">Reject</span>
											<span className="btn btn-orange">Approve</span>
										</div>
									</div>
								</div>
								<span className="how-num">04</span>
								<h3 className="step-title">Approve and relax</h3>
								<p className="step-desc">
									Anything important waits as a draft for your OK, for up to 7
									days.
								</p>
							</li>
						</ol>
					</div>
				</section>

				{/* EVERYTHING INCLUDED: the numbers, then what the other sections skip. */}
				<section className="section features-section" id="features">
					<canvas
						className="particles-canvas"
						data-particles
						role="img"
						aria-label="A field of orange dots rolling like a slow wave"
					/>
					<div className="container">
						<span className="pill-label">EVERYTHING INCLUDED</span>
						<h2 className="section-heading">One workspace, every tool</h2>
						<dl className="stat-row reveal-up">
							{STATS.map(([n, label]) => (
								<div key={label}>
									<dt>{label}</dt>
									<dd>{n}</dd>
								</div>
							))}
						</dl>
						<div className="control-list">
							{MORE.map(([Icon, name, text]) => (
								<div key={name} className="control-row">
									<div className="control-icon">
										<Icon size={16} aria-hidden="true" />
									</div>
									<h3 className="control-title">{name}</h3>
									<p className="control-desc">{text}</p>
								</div>
							))}
						</div>
					</div>
				</section>

				{/* 10. PRICING: the same plans and words as Settings > Plan & usage. */}
				<section className="section" id="pricing">
					<div className="container">
						<div className="section-header-center">
							<span className="pill-label">PRICING</span>
							<h2 className="section-heading">
								Start free, upgrade when you need more
							</h2>
							<p className="section-sub">
								Every plan has every feature. Plans differ only in credits. Chat
								on your own API keys costs 0 credits.
							</p>
						</div>
						<div className="pricing-grid">
							{(Object.keys(PLANS) as (keyof typeof PLANS)[]).map((id) => {
								const p = PLANS[id];
								return (
									<article
										key={id}
										className={`plan-card${id === "premium" ? " plan-premium orbit-border" : ""}`}
									>
										<p className="plan-name">{p.name}</p>
										<p className="plan-price">
											{p.price ? `$${p.price}` : "Free"}
											{p.price > 0 && <span> / mo</span>}
										</p>
										<p className="plan-credits">
											{p.credits.toLocaleString("en-US")} credits / mo
										</p>
										<p className="plan-perk">{PERKS[id]}</p>
										<ul className="plan-list">
											{FEATURES.map((f) => (
												<li key={f}>
													<span className="plan-check">✓</span>
													{f}
												</li>
											))}
										</ul>
										<Link
											href={start}
											className={`btn plan-btn ${id === "premium" ? "btn-orange" : "btn-secondary"}`}
										>
											{p.price ? `Choose ${p.name}` : "Start free"}
										</Link>
									</article>
								);
							})}
						</div>
						<div className="addon-strip">
							<div>
								<div className="addon-title">
									Credit pack: {PACK.credits.toLocaleString("en-US")} credits
									for ${PACK.price}
								</div>
								<div className="addon-sub">
									Bought credits never expire and are used after your plan's.
								</div>
							</div>
							<Link href={start} className="btn btn-secondary">
								Buy
							</Link>
						</div>
					</div>
				</section>

				{/* 11. FAQ */}
				<section className="section" id="faq">
					<div className="container">
						<div className="section-header-center">
							<span className="pill-label">FAQ</span>
							<h2 className="section-heading">Answers before you ask</h2>
						</div>

						<div className="faq-frame">
							<div className="faq-item open">
								<button type="button" className="faq-q" aria-expanded="true">
									<span>What is a credit?</span>
									<svg
										aria-hidden="true"
										className="faq-chevron"
										width="16"
										height="16"
										viewBox="0 0 24 24"
										fill="none"
										stroke="currentColor"
										strokeWidth="1.75"
										strokeLinecap="round"
										strokeLinejoin="round"
									>
										<polyline points="6 9 12 15 18 9" />
									</svg>
								</button>
								<div className="faq-a-wrap">
									<div className="faq-a-inner">
										<p className="faq-a">
											Credits pay for what your agents use: model replies,
											images, video, music and the cloud computer. Plans refill
											every month, and chat on your own API keys costs 0
											credits.
										</p>
									</div>
								</div>
							</div>

							<div className="faq-item">
								<button type="button" className="faq-q" aria-expanded="false">
									<span>Can I use my own model keys?</span>
									<svg
										aria-hidden="true"
										className="faq-chevron"
										width="16"
										height="16"
										viewBox="0 0 24 24"
										fill="none"
										stroke="currentColor"
										strokeWidth="1.75"
										strokeLinecap="round"
										strokeLinejoin="round"
									>
										<polyline points="6 9 12 15 18 9" />
									</svg>
								</button>
								<div className="faq-a-wrap">
									<div className="faq-a-inner">
										<p className="faq-a">
											Yes. Plug in your own API keys from OpenRouter, Anthropic,
											OpenAI, Google Gemini, DeepSeek, Mistral, or ≈50 supported
											providers. Chat using your own keys costs 0 credits.
										</p>
									</div>
								</div>
							</div>

							<div className="faq-item">
								<button type="button" className="faq-q" aria-expanded="false">
									<span>Is my data safe?</span>
									<svg
										aria-hidden="true"
										className="faq-chevron"
										width="16"
										height="16"
										viewBox="0 0 24 24"
										fill="none"
										stroke="currentColor"
										strokeWidth="1.75"
										strokeLinecap="round"
										strokeLinejoin="round"
									>
										<polyline points="6 9 12 15 18 9" />
									</svg>
								</button>
								<div className="faq-a-wrap">
									<div className="faq-a-inner">
										<p className="faq-a">
											App sign-ins and keys are held by the connector and never
											stored by Hexlop. Your files and agent memories are
											strictly scoped to your account.
										</p>
									</div>
								</div>
							</div>

							<div className="faq-item">
								<button type="button" className="faq-q" aria-expanded="false">
									<span>What can the cloud computer do?</span>
									<svg
										aria-hidden="true"
										className="faq-chevron"
										width="16"
										height="16"
										viewBox="0 0 24 24"
										fill="none"
										stroke="currentColor"
										strokeWidth="1.75"
										strokeLinecap="round"
										strokeLinejoin="round"
									>
										<polyline points="6 9 12 15 18 9" />
									</svg>
								</button>
								<div className="faq-a-wrap">
									<div className="faq-a-inner">
										<p className="faq-a">
											Each agent gets its own Linux desktop with Chrome and
											LibreOffice. They browse, write code, fill forms and run
											scripts. You can watch live, take control with one click,
											and open a root terminal on your computer.
										</p>
									</div>
								</div>
							</div>

							<div className="faq-item">
								<button type="button" className="faq-q" aria-expanded="false">
									<span>What happens when I run out of credits?</span>
									<svg
										aria-hidden="true"
										className="faq-chevron"
										width="16"
										height="16"
										viewBox="0 0 24 24"
										fill="none"
										stroke="currentColor"
										strokeWidth="1.75"
										strokeLinecap="round"
										strokeLinejoin="round"
									>
										<polyline points="6 9 12 15 18 9" />
									</svg>
								</button>
								<div className="faq-a-wrap">
									<div className="faq-a-inner">
										<p className="faq-a">
											Agents stop until your plan refills next month, or add a
											pack of 10,000 credits for $10. Chat on your own API keys
											keeps working at 0 credits.
										</p>
									</div>
								</div>
							</div>

							<div className="faq-item">
								<button type="button" className="faq-q" aria-expanded="false">
									<span>Can agents act without asking me?</span>
									<svg
										aria-hidden="true"
										className="faq-chevron"
										width="16"
										height="16"
										viewBox="0 0 24 24"
										fill="none"
										stroke="currentColor"
										strokeWidth="1.75"
										strokeLinecap="round"
										strokeLinejoin="round"
									>
										<polyline points="6 9 12 15 18 9" />
									</svg>
								</button>
								<div className="faq-a-wrap">
									<div className="faq-a-inner">
										<p className="faq-a">
											Only if you set them to Full mode. In Ask mode they
											confirm before each action, in Plan mode they only read,
											and routine actions arrive as drafts waiting up to 7 days
											for your Approve or Reject.
										</p>
									</div>
								</div>
							</div>
						</div>
					</div>
				</section>

				{/* 12. FINAL CTA */}
				<section className="final-cta-outer" id="final-cta">
					<div className="curtain-card final-cta-card">
						<canvas
							className="curtain-canvas"
							data-curtain="cta"
							role="img"
							aria-label="Warm grainy vertical orange light curtain"
						></canvas>
						<div className="curtain-reveal">
							<div className="cta-faces" aria-hidden="true">
								<span className="cta-face">
									<Face shape="controller" color="#ff7a1a" size={52} />
								</span>
								<span className="cta-face">
									<Face shape="lightbulb" color="#4cb3ff" size={52} />
								</span>
								<span className="cta-face">
									<Face shape="witch-hat" color="#f5b83d" size={52} />
								</span>
								<span className="cta-face">
									<Face shape="rocket" color="#ff6b8a" size={52} />
								</span>
								<span className="cta-face">
									<Face shape="mug" color="#3dd9a4" size={52} />
								</span>
							</div>
							<h2 className="final-cta-h2">Meet your first agent</h2>
							<p className="final-cta-sub">
								Free to start. Your team is ready in a minute.
							</p>
							<Link
								href={start}
								className="btn btn-black orbit-border cta-orbit"
							>
								Get started free
							</Link>
						</div>
					</div>
				</section>
			</main>

			<LandingFooter signedIn={signedIn} />
			<LandingEffects />
		</div>
	);
}

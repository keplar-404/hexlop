import { PACK } from "@repo/shared/credits";

const QA: [string, string][] = [
	[
		"What is a credit?",
		"Credits pay for what your agents use: model replies, web search, images, video, music and the cloud computer. A credit works on any of them. Plans refill every month. What runs on your own API keys costs 0 credits.",
	],
	[
		"Can I use my own model keys?",
		"Yes. Plug in your own API keys from OpenRouter, Anthropic, OpenAI, Google Gemini, DeepSeek, Mistral, or ≈50 supported providers. Chat, images and video on your own keys cost 0 credits and need no plan, and a saved OpenRouter key also covers speech, music, transcripts and calls. Web search, app actions and the cloud computer use credits.",
	],
	[
		"Is my data safe?",
		"Your chats, files and agent memories are tied to your account. We never sell them, never use them for ads and never use them to train AI models. App sign-ins are held by our connector, not by Hexlop, and your own model keys are stored encrypted.",
	],
	[
		"Is Hexlop open source?",
		"Yes. The code is on GitHub under the Apache License 2.0. You can read it, change it and run your own copy. Plans pay for the version we host for you: the models, the cloud computers and the storage.",
	],
	[
		"What can the cloud computer do?",
		"Each agent gets its own screen on a real Linux desktop with the usual apps installed: Chrome, LibreOffice, GIMP, a terminal and a file manager. They browse, write code, fill forms and run scripts. You can watch live, take control with one click, and open a root terminal on your computer.",
	],
	[
		"What happens when I run out of credits?",
		`Our models and paid tools stop until your plan refills next month, or add a pack of ${PACK.credits.toLocaleString("en-US")} credits for $${PACK.price}. Everything on your own API keys keeps working at 0 credits.`,
	],
	[
		"Can agents act without asking me?",
		"Only if you set them to Full mode. In Ask mode they confirm before each action, in Plan mode they only read, and routine actions arrive as drafts waiting up to 7 days for your Approve or Reject.",
	],
];

// One question; the first starts open. landing-effects toggles them.
function FaqItem({
	q,
	open,
	children,
}: {
	q: string;
	open: boolean;
	children: string;
}) {
	return (
		<div className={open ? "faq-item open" : "faq-item"}>
			<button type="button" className="faq-q" aria-expanded={open}>
				<span>{q}</span>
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
					<p className="faq-a">{children}</p>
				</div>
			</div>
		</div>
	);
}

// Questions and answers.
export function Faq() {
	return (
		<>
			{/* 11. FAQ */}
			<section className="section" id="faq">
				<div className="container">
					<div className="section-header-center">
						<span className="pill-label">FAQ</span>
						<h2 className="section-heading">Answers before you ask</h2>
					</div>

					<div className="faq-frame">
						{QA.map(([q, a], i) => (
							<FaqItem key={q} q={q} open={i === 0}>
								{a}
							</FaqItem>
						))}
					</div>
				</div>
			</section>
		</>
	);
}

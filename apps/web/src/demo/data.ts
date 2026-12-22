// Demo data: a large, made-up workspace generated in the browser (switch: Settings > Account).
// To remove: delete the src/demo folder, its import in instrumentation-client.ts and its switch in settings/account.tsx.
// Seeded, so it looks the same on every reload. Shapes match the backend's responses.

type Json = Record<string, unknown>;

// Seeded random numbers (mulberry32).
let seed = 42;
const rand = () => {
	seed = (seed + 0x6d2b79f5) | 0;
	let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = <T>(a: readonly T[]) => a[Math.floor(rand() * a.length)];
const iso = (ms: number) => new Date(ms).toISOString();

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const NOW = Date.now();

// ---- Agents and groups

const AGENTS = [
	[
		"Hexlop",
		"witch-hat",
		"ff7a1a",
		"fluffy",
		"Your admin: runs the team and its groups.",
	],
	[
		"Research Scout",
		"magnifier",
		"3dd9a5",
		"flat",
		"Finds sources, compares options, cites everything.",
	],
	[
		"SEO Wizard",
		"shield",
		"e5e5e5",
		"fluffy",
		"Keyword research, audits and content briefs.",
	],
	[
		"Inbox Butler",
		"book",
		"4db8ff",
		"flat",
		"Triages email, drafts replies, never sends without you.",
	],
	[
		"Dev Helper",
		"paint-brush",
		"8b7cf6",
		"glass",
		"Reviews PRs, runs tests on the cloud computer.",
	],
	[
		"Sales Pilot",
		"rocket",
		"ff6b8b",
		"fluffy",
		"Pipeline updates, lead research, follow-ups.",
	],
	[
		"Social Spark",
		"star",
		"f5b83d",
		"flat",
		"Posts, replies and weekly social reports.",
	],
	[
		"Finance Owl",
		"cat",
		"3dd9a5",
		"fluffy",
		"Invoices, Stripe payouts and monthly numbers.",
	],
	[
		"Data Miner",
		"brain",
		"4db8ff",
		"flat",
		"Spreadsheets, charts and clean exports.",
	],
	[
		"Calendar Buddy",
		"bunny",
		"ff6b8b",
		"flat",
		"Schedules, reminders and meeting notes.",
	],
] as const;

export const agents = AGENTS.map(
	([title, shape, color, material, blurb], i) => ({
		id: `demo-agent-${i}`,
		title,
		admin: i === 0,
		avatar: `g:${shape}.${color}${material === "flat" ? "" : `.${material}`}`,
		blurb,
	}),
);

const GROUPS = [
	["Launch team", [1, 2, 6]],
	["Growth squad", [5, 6, 8]],
	["Ops room", [3, 9, 7]],
	["Engineering", [4, 8]],
] as const;

export const groups = GROUPS.map(([name, members], i) => ({
	id: `demo-group-${i}`,
	name,
	members: members.map((m) => agents[m].id),
	names: members.map((m) => agents[m].title),
}));

// ---- Conversation turns (user message, tool steps, reply)

type Step = {
	name: string;
	label: string;
	input: Json;
	output: Json;
	failed?: boolean;
};
type Turn = { user: string; steps: Step[]; reply: string };

const step = (
	name: string,
	label: string,
	input: Json = {},
	output: Json = { ok: true },
): Step => ({ name, label, input, output });

// ---- Media the demo chats made: public, freely licensed files (served by answer.ts).

export const MEDIA: Record<
	string,
	{ url: string; name: string; size: number; type: string }
> = {
	"demo/launch-hero.jpg": {
		url: "https://picsum.photos/seed/hexlop-launch/1600/900",
		name: "launch-hero.jpg",
		size: 214_307,
		type: "image/jpeg",
	},
	"demo/launch-square.jpg": {
		url: "https://picsum.photos/seed/hexlop-square/1080/1080",
		name: "launch-square.jpg",
		size: 188_021,
		type: "image/jpeg",
	},
	"demo/launch-story.jpg": {
		url: "https://picsum.photos/seed/hexlop-story/900/1600",
		name: "launch-story.jpg",
		size: 201_554,
		type: "image/jpeg",
	},
	"demo/office.jpg": {
		url: "https://picsum.photos/seed/hexlop-office/1600/900",
		name: "office-moodboard.jpg",
		size: 243_118,
		type: "image/jpeg",
	},
	"demo/product.jpg": {
		url: "https://picsum.photos/seed/hexlop-product/1200/1200",
		name: "product-shot.jpg",
		size: 176_442,
		type: "image/jpeg",
	},
	"demo/teaser.mp4": {
		url: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
		name: "launch-teaser.mp4",
		size: 1_128_375,
		type: "video/mp4",
	},
	"demo/jingle.mp3": {
		url: "https://interactive-examples.mdn.mozilla.net/media/cc0-audio/t-rex-roar.mp3",
		name: "launch-jingle.mp3",
		size: 39_868,
		type: "audio/mpeg",
	},
	"demo/report.pdf": {
		url: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
		name: "november-report.pdf",
		size: 13_264,
		type: "application/pdf",
	},
};
const file = (key: string) => {
	const { name, size, type } = MEDIA[key];
	return { key, name, size, type };
};
const image = (key: string, aspect: string, prompt: string) =>
	step("media", "Made an image", { kind: "image", aspect, prompt }, file(key));

const TURNS: Record<string, Turn[]> = {
	research: [
		{
			user: "Compare the 3 cheapest ways to run AI agents for a 10-person team, with real numbers.",
			steps: [
				step(
					"web_search",
					"Searched the web for “AI agent platform pricing teams 2026”",
					{},
					{ results: 10 },
				),
				step("web_fetch", "Read 7 pricing pages"),
				step(
					"computer_bash",
					"Worked out a month for 10 people at 40 tasks a day",
				),
			],
			reply:
				"I priced a month for **10 people, 40 tasks a day each** (about 8,800 tasks).\n\n| Option | Monthly cost | Setup | Good for |\n|---|---|---|---|\n| Hexlop Standard × 10 | **$200** | Minutes | Teams who want agents, routines and a computer in one place |\n| DIY: API keys + a VPS | ~$140 + your time | Days | Engineers who like to tinker |\n| Per-seat AI assistants | $300–$600 | Minutes | Chat only, no routines |\n\n### What the numbers hide\n\n- **DIY** looks cheapest, but someone keeps it running. At even 2 hours a week, that costs more than the difference.\n- **Per-seat assistants** don't act on their own: no schedules, no approvals, no computer.\n- Model costs swing the most. Running everyday tasks on a low-cost model and only hard ones on a top model cut the bill by **about 60%** in the tests I read.\n\nSources: vendor pricing pages (checked today), two public benchmarks, and our own usage data.",
		},
		{
			user: "Find 5 competitors of Linear and put them in a Google Sheet with pricing.",
			steps: [
				step(
					"web_search",
					"Searched the web for “Linear alternatives 2026 pricing”",
					{ query: "Linear alternatives 2026 pricing" },
					{ results: 8 },
				),
				step("web_fetch", "Read 6 pages", { urls: 6 }),
				step(
					"apps__GOOGLESHEETS_CREATE_SPREADSHEET",
					"Created the sheet “Linear competitors”",
					{ title: "Linear competitors" },
				),
				step("apps__GOOGLESHEETS_BATCH_UPDATE", "Wrote 5 rows to the sheet", {
					rows: 5,
				}),
			],
			reply:
				"Done — **5 competitors** are in the sheet *Linear competitors*:\n\n| Tool | From | Free plan |\n|---|---|---|\n| Jira | $8.60/user | Yes |\n| Shortcut | $8.50/user | Yes |\n| Height | $6.99/user | Yes |\n| Plane | $7/user | Yes |\n| ClickUp | $7/user | Yes |\n\nWant me to add a column for integrations?",
		},
		{
			user: "Summarize the latest research on AI agents in customer support.",
			steps: [
				step(
					"web_search",
					"Searched the web for “AI agents customer support study 2026”",
				),
				step("web_fetch", "Read 4 reports"),
			],
			reply:
				"Three findings stand out:\n\n1. **Resolution time** drops 30–45% when agents handle tier-1 tickets.\n2. **CSAT** stays flat or rises slightly when a human can take over in one click.\n3. The biggest failure is **missing context** from past tickets, not model quality.\n\nSources: Gartner (Mar 2026), Zendesk CX Trends, Intercom's Fin report.",
		},
	],
	seo: [
		{
			user: "Audit hexlop.com for SEO issues and give me the top fixes.",
			steps: [
				step("web_fetch", "Crawled 42 pages of hexlop.com"),
				step("web_search", "Checked rankings for 12 keywords"),
				step(
					"apps__GOOGLESHEETS_CREATE_SPREADSHEET",
					"Saved the audit to “hexlop.com SEO audit”",
				),
			],
			reply:
				"Top fixes, in order of impact:\n\n- **17 pages** have no meta description.\n- `/pricing` and `/plans` compete for the same keyword — merge them.\n- Images on the blog are **2.4 MB** on average; compress to WebP.\n- Add FAQ schema to `/docs/routines`.\n\nFull list is in the sheet.",
		},
		{
			user: "Write a content brief for “AI agent for small business”.",
			steps: [
				step("web_search", "Searched the top 10 results"),
				step("web_fetch", "Read 10 competing articles"),
			],
			reply:
				"**Brief: AI agent for small business**\n\n- Intent: commercial, comparison\n- Length: ~1,800 words\n- H2s: What it does · Real tasks it automates · Cost vs a VA · How to start in a day\n- Must cover: approvals, data privacy, integrations with Gmail and Sheets",
		},
	],
	inbox: [
		{
			user: "What came in overnight that needs me?",
			steps: [
				step("apps__GMAIL_FETCH_EMAILS", "Fetched 38 new emails from Gmail", {
					since: "yesterday 6pm",
				}),
				step("apps__GMAIL_ADD_LABEL", "Labelled 29 as newsletters or receipts"),
			],
			reply:
				"**3 need you:**\n\n1. **Acme Corp** — contract redlines, they want an answer by Thursday.\n2. **Maya (design)** — asking which hero image to ship.\n3. **Stripe** — a payout failed; your bank details need updating.\n\nI drafted replies for 1 and 2. Want to see them?",
		},
		{
			user: "Draft a polite no to the conference sponsorship request.",
			steps: [
				step("apps__GMAIL_FETCH_EMAILS", "Found the sponsorship email"),
				step("apps__GMAIL_CREATE_DRAFT", "Saved a draft reply"),
			],
			reply:
				"Draft saved in Gmail:\n\n> Hi Jordan, thanks for thinking of us! We're not sponsoring events this quarter, but I'd love to stay in touch for next year.\n\nIt's in Drafts — nothing was sent.",
		},
	],
	dev: [
		{
			user: "Run the test suite on the cloud computer and tell me what fails.",
			steps: [
				step(
					"computer_bash",
					"Ran `git pull && bun install`",
					{ cmd: "git pull && bun install" },
					{ exitCode: 0 },
				),
				step(
					"computer_bash",
					"Ran `bun test`",
					{ cmd: "bun test" },
					{ exitCode: 1 },
				),
				step("computer_screenshot", "Took a screenshot of the failing test"),
			],
			reply:
				"**2 of 214 tests fail**, both in `routines.test.ts`:\n\n- `nextRun` returns the wrong day for `weekly` across a DST change.\n- `capRefusal` expects the old error text.\n\nThe first is a real bug — want me to open a PR with a fix?",
		},
		{
			user: "Review PR #482 and leave comments.",
			steps: [
				step("apps__GITHUB_GET_PULL_REQUEST", "Read PR #482 (14 files)"),
				step("apps__GITHUB_CREATE_REVIEW_COMMENT", "Left 4 review comments"),
			],
			reply:
				"Left **4 comments** on #482:\n\n- A missing `await` in `saveSession`.\n- The new index needs a migration.\n- Two naming nits.\n\nOverall it's close — I marked it *Request changes*.",
		},
	],
	sales: [
		{
			user: "Update the pipeline from yesterday's calls.",
			steps: [
				step("apps__GOOGLECALENDAR_LIST_EVENTS", "Read 5 calls from Calendar"),
				step("apps__HUBSPOT_UPDATE_DEAL", "Updated 4 deals in HubSpot"),
			],
			reply:
				"Pipeline updated:\n\n- **Northwind** → Proposal ($24k)\n- **Globex** → Negotiation ($61k)\n- **Initech** → Closed lost (budget)\n- **Umbrella** → Discovery\n\nWeighted pipeline is now **$142k**, up 12% this week.",
		},
	],
	social: [
		{
			user: "Make 2 product shots for Instagram and write captions.",
			steps: [
				image(
					"demo/product.jpg",
					"1:1",
					"Minimal product shot, soft shadow, beige background",
				),
				image(
					"demo/office.jpg",
					"16:9",
					"Bright desk with a laptop and plants, morning light",
				),
			],
			reply:
				"Two shots, with captions to match:\n\n**1. The square shot**\n> Your team, minus the busywork. Hexlop agents read the inbox, fill the sheets and ship the report before your coffee is cold. ☕\n> #AIagents #productivity #automation\n\n**2. The desk shot**\n> Monday 9:00. Three agents already finished what used to take your whole morning.\n> Start free → link in bio\n\nBest posting times for your audience: **Tue and Thu, 11:00–13:00**. I can schedule both.",
		},
		{
			user: "Draft this week's LinkedIn post about routines.",
			steps: [step("web_search", "Looked at what performed well last month")],
			reply:
				"Here's a draft:\n\n> Your AI agent shouldn't wait for you to ask. With **routines**, it checks your inbox at 8am, summarizes new leads, and only pings you when something needs a decision. ☕\n\nWant a shorter version for X?",
		},
	],
	finance: [
		{
			user: "Put November's numbers in a PDF report I can send to the board.",
			steps: [
				step(
					"apps__GOOGLESHEETS_BATCH_GET",
					"Read the sheet “Finance 2026”",
					{},
					{ rows: 412 },
				),
				step("computer_bash", "Built the charts and the PDF on the computer"),
				step(
					"share_file",
					"Shared november-report.pdf",
					{ path: "~/november-report.pdf" },
					file("demo/report.pdf"),
				),
			],
			reply:
				"The report is attached: **november-report.pdf** (4 pages).\n\n### Highlights\n\n- Revenue **$48,210**, up 9% on October.\n- Refunds down 22% after the onboarding fix.\n- Cash runway: **19 months** at the current burn.\n\n### What changed\n\nMost of the growth came from the Standard plan (+64 accounts). Premium stayed flat; two Premium customers moved to annual billing, which shows up in December.\n\nShall I email it to the board list with a short cover note?",
		},
		{
			user: "How did we do last month?",
			steps: [
				step("apps__STRIPE_LIST_PAYOUTS", "Fetched 31 Stripe payouts"),
				step(
					"apps__GOOGLESHEETS_BATCH_UPDATE",
					"Updated the “Monthly numbers” sheet",
				),
			],
			reply:
				"**November:**\n\n| | Amount | vs Oct |\n|---|---|---|\n| Revenue | $48,210 | +9% |\n| Refunds | $1,120 | −22% |\n| Net | $47,090 | +11% |\n\nOne failed payout (bank details) — Inbox Butler flagged it too.",
		},
	],
	data: [
		{
			user: "Clean up the signups export and chart signups per week.",
			steps: [
				step(
					"computer_bash",
					"Ran a cleanup script on signups.csv",
					{},
					{ exitCode: 0 },
				),
				step(
					"apps__GOOGLESHEETS_CREATE_CHART",
					"Added a weekly chart to the sheet",
				),
			],
			reply:
				"Cleaned **12,408 rows** (removed 311 duplicates and 46 test accounts). Weekly signups are up **18%** over the last 6 weeks — the chart is on the *Summary* tab.",
		},
	],
	calendar: [
		{
			user: "Find 30 minutes with Maya and Sam next week.",
			steps: [
				step("apps__GOOGLECALENDAR_FIND_FREE_SLOTS", "Checked 3 calendars"),
				step("apps__GOOGLECALENDAR_CREATE_EVENT", "Held Tue 2:30 PM"),
			],
			reply:
				"Held **Tuesday 2:30–3:00 PM** for you, Maya and Sam (it's a hold, not sent yet). Want me to send the invite?",
		},
	],
	admin: [
		{
			user: "Plan our launch week: a hero image for the site, a square post and a story, a short teaser video and a jingle.",
			steps: [
				step(
					"delegate",
					"Asked Social Buzz for copy and Research Scout for timing",
				),
				image(
					"demo/launch-hero.jpg",
					"16:9",
					"Calm sunrise over a city, warm light, space for a headline",
				),
				image(
					"demo/launch-square.jpg",
					"1:1",
					"Same scene, square crop for the feed",
				),
				image(
					"demo/launch-story.jpg",
					"9:16",
					"Same scene, tall crop for stories",
				),
				step(
					"video",
					"Made a 6-second teaser",
					{
						aspectRatio: "16:9",
						prompt: "Slow push-in on a flower opening at dawn",
					},
					file("demo/teaser.mp4"),
				),
				step(
					"media",
					"Made a 5-second jingle",
					{ kind: "music", prompt: "Short upbeat logo sting" },
					file("demo/jingle.mp3"),
				),
			],
			reply:
				"Here's the launch kit. Everything is in **Files** too.\n\n## The plan\n\n| Day | What goes out | Who |\n|---|---|---|\n| Mon | Teaser video on X and LinkedIn | Social Buzz |\n| Tue | Blog post: *Why your agents should work while you sleep* | SEO Wizard |\n| Wed | Launch: site hero, email to 4,812 subscribers | Inbox Butler |\n| Thu | Customer story + square post | Social Buzz |\n| Fri | Recap thread with the first numbers | Data Cruncher |\n\n## Why this order\n\nResearch Scout found that launches mid-week get **about 30% more** first-day signups than Monday launches, and a teaser two days before lifts the launch post's reach. The jingle plays at the end of the teaser and in the product tour.\n\n## What I need from you\n\n1. Pick the hero: the wide one above, or ask for another.\n2. Approve the email when Inbox Butler sends the draft (Wednesday, 8:00).\n\nWant me to set these up as routines so they go out on their own?",
		},
		{
			user: "Give me a status of the whole team today.",
			steps: [
				step("list_agents", "Listed 9 agents"),
				step("routine", "Checked 10 routines"),
			],
			reply:
				"**Today so far:**\n\n- 47 routine runs, **44 succeeded**, 2 failed, 1 waiting for you.\n- Inbox Butler has a draft to approve.\n- Dev Helper found 2 failing tests.\n\nEverything else is on track.",
		},
	],
};
const ROLE = [
	"admin",
	"research",
	"seo",
	"inbox",
	"dev",
	"sales",
	"social",
	"finance",
	"data",
	"calendar",
];

// ---- eve stream events for a list of turns

function transcript(turns: Turn[], start: number) {
	const events: Json[] = [];
	let line = 0;
	let at = start;
	let run = 0;
	const add = (type: string, scope: Json, data: Json) => {
		events.push({
			type,
			scope,
			data,
			meta: { position: { line: line++, index: 0 }, at: iso(at) },
		});
		at += 1500 + rand() * 4000;
	};
	add(
		"session.started",
		{},
		{
			runtime: {
				agentId: "ai-agent",
				agentName: "ai-agent",
				eveVersion: "1.0.0-rc.18",
			},
		},
	);
	turns.forEach((t, ti) => {
		const turnId = `turn_${ti}`;
		const deliveryId = `demo-delivery-${ti}`;
		add(
			"delivery.admitted",
			{},
			{
				source: { channel: "channel:eve" },
				principal: { id: "demo", type: "user" },
				deliveryId,
			},
		);
		add(
			"turn.started",
			{ turnId },
			{ cause: { deliveryId }, turnId, follows: null },
		);
		add(
			"delivery.consumed",
			{ turnId },
			{ parts: [{ kind: "text", text: t.user }], turnId },
		);
		for (const s of t.steps) {
			const runId = `run_${run++}`;
			const sc = { runId, turnId };
			const callId = `call-${runId}`;
			add("model.requested", sc, { owner: { turnId }, runId });
			add("model.started", sc, {
				runId,
				attempt: 0,
				modelId: "anthropic/claude-sonnet-5.5",
			});
			add("call.requested", sc, {
				input: s.input,
				owner: { runId },
				callId,
				capability: { kind: "tool", name: s.name, label: s.label },
			});
			add("call.started", sc, { callId });
			add("call.settled", sc, {
				label: s.label,
				callId,
				output: s.output,
				outcome: s.failed ? "failed" : "completed",
			});
			add("model.settled", sc, {
				runId,
				outcome: "completed",
				finishReason: "tool-calls",
			});
			add("usage.recorded", sc, {
				kind: "model",
				owner: { runId },
				usage: {
					inputTokens: 9000 + Math.floor(rand() * 9000),
					outputTokens: 80,
					cacheReadTokens: 6000,
					cacheWriteTokens: 0,
				},
			});
		}
		const runId = `run_${run++}`;
		const sc = { runId, turnId };
		add("model.requested", sc, { owner: { turnId }, runId });
		add("model.started", sc, {
			runId,
			attempt: 0,
			modelId: "anthropic/claude-sonnet-5.5",
		});
		add("content.completed", sc, {
			kind: "text",
			phase: "final",
			runId,
			value: t.reply,
			partId: `${runId}.0`,
		});
		add("model.settled", sc, {
			runId,
			outcome: "completed",
			finishReason: "stop",
		});
		add("usage.recorded", sc, {
			kind: "model",
			owner: { runId },
			usage: {
				inputTokens: 12000,
				outputTokens: 240,
				cacheReadTokens: 9000,
				cacheWriteTokens: 0,
			},
		});
		add("delivery.settled", {}, { turnId, outcome: "completed", deliveryId });
		add(
			"turn.settled",
			{ turnId },
			{ reply: [`${runId}.0`], turnId, outcome: "completed" },
		);
		at += 20 * MIN + rand() * 6 * HOUR;
	});
	return { events, end: at };
}

// ---- Routines and their runs

const ROUTINES = [
	{
		agent: 0,
		name: "Morning team summary",
		startAt: "09:00",
		repeat: "daily",
		app: null,
		p: 0.95,
	},
	{
		agent: 3,
		name: "Important email digest",
		startAt: "",
		repeat: "once",
		app: "gmail",
		p: 0.9,
		perDay: 3,
	},
	{
		agent: 3,
		name: "Draft replies to clients",
		startAt: "",
		repeat: "once",
		app: "gmail",
		p: 0.5,
	},
	{
		agent: 4,
		name: "Nightly test run",
		startAt: "02:00",
		repeat: "daily",
		app: null,
		p: 0.9,
	},
	{
		agent: 4,
		name: "New PR review",
		startAt: "",
		repeat: "once",
		app: "github",
		p: 0.55,
		perDay: 2,
	},
	{
		agent: 2,
		name: "Weekly rank check",
		startAt: "08:00",
		repeat: "weekly",
		app: null,
		p: 1 / 7,
	},
	{
		agent: 5,
		name: "Lead follow-up",
		startAt: "10:30",
		repeat: "weekdays",
		app: null,
		p: 0.7,
	},
	{
		agent: 6,
		name: "Slack mentions recap",
		startAt: "",
		repeat: "once",
		app: "slack",
		p: 0.6,
		perDay: 2,
	},
	{
		agent: 7,
		name: "Stripe payout check",
		startAt: "",
		repeat: "once",
		app: "stripe",
		p: 0.4,
	},
	{
		agent: 8,
		name: "Monthly metrics export",
		startAt: "07:00",
		repeat: "monthly",
		app: null,
		p: 1 / 30,
	},

	// More per agent, so every agent shows scheduled and app-triggered routines.
	{
		agent: 0,
		name: "Weekly team report",
		startAt: "17:00",
		repeat: "weekly",
		app: null,
		p: 1 / 7,
		steps: ["Read the week's runs", "Wrote the report"],
		reply: "This week: 312 runs, 94% succeeded, 6 drafts approved.",
	},
	{
		agent: 0,
		name: "When a teammate mentions Hexlop",
		startAt: "",
		repeat: "once",
		app: "slack",
		p: 0.35,
		steps: ["Read the Slack mention", "Replied in the thread"],
		reply: "Answered Maya in #launch: the routine report is ready.",
	},
	{
		agent: 1,
		name: "New page in research notes",
		startAt: "",
		repeat: "once",
		app: "notion",
		p: 0.4,
		steps: ["Read the new Notion page", "Added 5 sources"],
		reply: "Added 5 sources to “Agent pricing”.",
	},
	{
		agent: 1,
		name: "Competitor news",
		startAt: "07:30",
		repeat: "daily",
		app: null,
		p: 0.8,
		steps: ["Searched the web for competitor news", "Read 4 articles"],
		reply: "Linear shipped AI triage; Height raised prices 10%.",
	},
	{
		agent: 2,
		name: "New row in the content plan",
		startAt: "",
		repeat: "once",
		app: "googlesheets",
		p: 0.3,
		steps: ["Read the new row", "Wrote a content brief"],
		reply: "Brief ready for “AI agent for small business”.",
	},
	{
		agent: 3,
		name: "New calendar invite",
		startAt: "",
		repeat: "once",
		app: "googlecalendar",
		p: 0.5,
		steps: ["Read the invite", "Checked for conflicts"],
		reply: "No conflicts; held the slot and drafted an accept.",
	},
	{
		agent: 4,
		name: "Issue labelled bug",
		startAt: "",
		repeat: "once",
		app: "github",
		p: 0.45,
		steps: ["Read the issue", "Reproduced it on the cloud computer"],
		reply: "Reproduced #511 and pushed a failing test.",
	},
	{
		agent: 5,
		name: "New deal in HubSpot",
		startAt: "",
		repeat: "once",
		app: "hubspot",
		p: 0.4,
		steps: ["Read the new deal", "Researched the company"],
		reply: "Globex: 400 staff, uses Salesforce, budget likely Q1.",
	},
	{
		agent: 5,
		name: "Lead replied by email",
		startAt: "",
		repeat: "once",
		app: "gmail",
		p: 0.5,
		steps: ["Read the reply", "Updated the deal stage"],
		reply: "Northwind replied: moved to Negotiation.",
	},
	{
		agent: 6,
		name: "Weekly social report",
		startAt: "16:00",
		repeat: "weekly",
		app: null,
		p: 1 / 7,
		steps: ["Fetched post stats", "Wrote the report"],
		reply: "Reach up 22%; the routines post did best.",
	},
	{
		agent: 7,
		name: "Stripe payment failed",
		startAt: "",
		repeat: "once",
		app: "stripe",
		p: 0.25,
		steps: ["Read the failed payment", "Drafted a dunning email"],
		reply: "Drafted a payment reminder to Initech.",
	},
	{
		agent: 7,
		name: "Monthly close",
		startAt: "09:00",
		repeat: "monthly",
		app: null,
		p: 1 / 30,
		steps: ["Exported the month's payouts", "Updated the P&L sheet"],
		reply: "November closed: net $47,090.",
	},
	{
		agent: 8,
		name: "New file in Drive",
		startAt: "",
		repeat: "once",
		app: "googledrive",
		p: 0.35,
		steps: ["Read the new CSV", "Cleaned and merged it"],
		reply: "Merged 1,240 rows into Signups.",
	},
	{
		agent: 8,
		name: "Daily metrics refresh",
		startAt: "06:00",
		repeat: "daily",
		app: null,
		p: 0.9,
		steps: ["Pulled yesterday's metrics", "Refreshed the dashboard"],
		reply: "Dashboard refreshed; signups +3% day over day.",
	},
	{
		agent: 9,
		name: "Daily agenda",
		startAt: "08:00",
		repeat: "daily",
		app: null,
		p: 0.9,
		steps: ["Read today's calendar", "Sent the agenda"],
		reply: "5 meetings today; 1 conflict at 2 PM.",
	},
	{
		agent: 9,
		name: "Meeting ended",
		startAt: "",
		repeat: "once",
		app: "googlecalendar",
		p: 0.6,
		steps: ["Read the meeting notes", "Wrote action items"],
		reply: "3 action items from the design review.",
	},
] as const;

type Run = {
	id: string;
	routine: number;
	chatId: string;
	trigger: "schedule" | "event" | "test";
	status: "ok" | "failed" | "needs_you" | "running";
	startedAt: number;
	endedAt: number | null;
	error: string | null;
	reply: string;
	steps: string[];
};

const RUN_STEPS: Record<number, string[]> = {
	0: ["Listed 9 agents", "Checked 10 routines", "Read yesterday's runs"],
	1: ["Fetched the new email from Gmail", "Summarized it in one line"],
	2: ["Read the client email", "Saved a reply draft for approval"],
	3: ["Ran `bun test` on the cloud computer", "Read the test report"],
	4: ["Read the pull request", "Left review comments"],
	5: ["Checked rankings for 12 keywords", "Updated the rank sheet"],
	6: ["Found 6 leads with no reply", "Drafted follow-ups for approval"],
	7: ["Fetched 14 Slack mentions", "Posted a recap"],
	8: ["Fetched today's Stripe payouts", "Compared with the bank feed"],
	9: ["Exported 12 metrics", "Updated the monthly dashboard"],
};
const RUN_REPLY: Record<number, string> = {
	0: "47 runs yesterday, 44 succeeded; Inbox Butler has 1 draft waiting.",
	1: "From Acme Corp: contract redlines attached, answer needed by Thursday.",
	2: "Drafted a reply to Northwind about the renewal — waiting for your approval.",
	3: "All 214 tests passed in 3m 12s.",
	4: "Reviewed PR #482: 4 comments, requested changes.",
	5: "Up on 7 of 12 keywords; “ai agent small business” is now #4.",
	6: "Drafted 6 follow-ups; 2 are waiting for your approval.",
	7: "14 mentions: 3 questions for you, the rest FYI.",
	8: "All payouts match the bank feed.",
	9: "Metrics exported; MRR up 9% month over month.",
};
const stepsOf = (i: number): string[] => {
	const r = ROUTINES[i];
	return [...("steps" in r ? r.steps : RUN_STEPS[i])];
};
const replyOf = (i: number) => {
	const r = ROUTINES[i];
	return "reply" in r ? r.reply : RUN_REPLY[i];
};
const ERRORS = [
	"Gmail rate limit, retried too often",
	"The cloud computer didn't start in time",
	"GitHub token expired",
	"Slack API timed out",
];

seed = 7;
export const routines = ROUTINES.map((r, i) => ({
	id: `demo-routine-${i}`,
	name: r.name,
	agentId: agents[r.agent].id,
	enabled: true,
	startAt: r.startAt ? `2025-12-01T${r.startAt}` : "",
	repeat: r.repeat,
	app: r.app,
	instructions: `${r.name}. Keep it short and only flag what needs a decision.`,
	steps: stepsOf(i)
		.map((s, n) => `${n + 1}. ${s}`)
		.join("\n"),
	autoOk: "1. Reading email, calendars and sheets.\n2. Saving drafts.",
	createdAt: iso(NOW - 365 * DAY),
}));
routines[8].enabled = false; // one paused routine

export const runs: Run[] = [];
ROUTINES.forEach((r, ri) => {
	for (let d = 365; d >= 0; d--) {
		const perDay = "perDay" in r ? r.perDay : 1;
		for (let k = 0; k < perDay; k++) {
			if (rand() > r.p) continue;
			const startedAt = NOW - d * DAY - rand() * 20 * HOUR;
			if (startedAt > NOW) continue;
			const roll = rand();
			const status: Run["status"] =
				d < 6 && roll < 0.06 ? "needs_you" : roll < 0.11 ? "failed" : "ok";
			const id = `demo-run-${ri}-${runs.length}`;
			runs.push({
				id,
				routine: ri,
				chatId: `demo-runchat-${ri}-${runs.length}`,
				trigger: r.app ? "event" : rand() < 0.04 ? "test" : "schedule",
				status,
				startedAt,
				endedAt: startedAt + (40 + rand() * 300) * 1000,
				error: status === "failed" ? pick(ERRORS) : null,
				reply:
					status === "failed"
						? "The run stopped before finishing."
						: replyOf(ri),
				steps: stepsOf(ri),
			});
		}
	}
});
// One run going on right now, to show the live state.
runs.push({
	id: "demo-run-1-live",
	routine: 1,
	chatId: "demo-runchat-1-live",
	trigger: "event",
	status: "running",
	startedAt: NOW - 40_000,
	endedAt: null,
	error: null,
	reply: "",
	steps: ["Fetched the new email from Gmail"],
});
runs.sort((a, b) => b.startedAt - a.startedAt);

// Drafts waiting for approval: the recent runs that need you.
export const approvals = runs
	.filter((r) => r.status === "needs_you")
	.map((r, i) => ({
		id: `demo-approval-${i}`,
		runId: r.id,
		chatId: r.chatId,
		routine: r.routine,
		title: pick([
			"Send reply to Northwind",
			"Post the weekly recap to #general",
			"Send 2 follow-up emails",
			"Merge PR #482",
		]),
		summary: pick([
			"Email draft, 4 sentences",
			"Slack message, 6 lines",
			"2 emails to leads",
			"GitHub merge",
		]),
		preview:
			"Hi Jordan,\n\nThanks for the quick turnaround on the contract. We're good with the changes in section 4 and will sign by Thursday.\n\nBest,\nYou",
		kind: "app" as const,
		createdAt: iso(r.startedAt + 60_000),
	}));

// ---- Chat histories

const chatTurns = new Map<
	string,
	{
		turns: Turn[];
		start: number;
		title: string;
		admin: boolean;
		avatar: string;
	}
>();
seed = 99;
agents.forEach((a, i) => {
	const bank = TURNS[ROLE[i]];
	const turns = Array.from(
		{ length: 3 + Math.floor(rand() * 3) },
		(_, n) => bank[n % bank.length],
	);
	chatTurns.set(a.id, {
		turns,
		start: NOW - (2 + rand() * 20) * DAY,
		title: a.title,
		admin: a.admin,
		avatar: a.avatar,
	});
});
groups.forEach((g, i) => {
	const turns = g.members.flatMap((m) =>
		TURNS[ROLE[agents.findIndex((a) => a.id === m)]].slice(0, 1),
	);
	chatTurns.set(g.id, {
		turns,
		start: NOW - (1 + i) * DAY,
		title: g.name,
		admin: false,
		avatar: agents[0].avatar,
	});
});

const transcripts = new Map<string, ReturnType<typeof transcript>>();
export function chatHistory(id: string) {
	let t = transcripts.get(id);
	const c = chatTurns.get(id);
	if (!t && c) {
		t = transcript(c.turns, c.start);
		transcripts.set(id, t);
	}
	const run = runs.find((r) => r.chatId === id);
	if (!t && run) {
		const r = routines[run.routine];
		t = transcript(
			[
				{
					user: r.instructions,
					steps: run.steps.map((label, n) => ({
						...step(
							/Gmail|email/.test(label)
								? "apps__GMAIL_FETCH_EMAILS"
								: /test|computer/.test(label)
									? "computer_bash"
									: "web_fetch",
							label,
						),
						failed: run.status === "failed" && n === run.steps.length - 1,
					})),
					reply:
						run.status === "failed"
							? `${run.error}. ${run.reply}`
							: run.reply || "Working on it…",
				},
			],
			run.startedAt,
		);
		transcripts.set(id, t);
	}
	if (!t) return undefined;
	const a = agents.find((x) => x.id === id);
	return {
		chat: {
			id,
			userId: "demo",
			title: c?.title ?? (run ? routines[run.routine].name : "Run"),
			instructions: a?.blurb ?? null,
			memory: "",
			eveSessionId: `demo-session-${id}`,
			admin: c?.admin ?? false,
			avatar:
				c?.avatar ?? (run ? agents[ROUTINES[run.routine].agent].avatar : null),
			createdAt: iso(c?.start ?? run?.startedAt ?? NOW),
			updatedAt: iso(t.end),
		},
		events: t.events,
	};
}
export const lastReply = (id: string) => {
	const c = chatTurns.get(id);
	return c
		? c.turns[c.turns.length - 1].reply
				.replace(/[*#>|`\n-]+/g, " ")
				.trim()
				.slice(0, 80)
		: "";
};
export const updatedAt = (id: string) => {
	const c = chatTurns.get(id);
	return c ? c.start + c.turns.length * 3 * HOUR : NOW;
};
export const ROUTINE_DEFS = ROUTINES;

// A chat's files for the Files tab: the media its turns made.
export function filesOf(id: string) {
	const c = chatTurns.get(id);
	const keys = new Set(
		(c?.turns ?? []).flatMap((t) =>
			t.steps.flatMap((s) =>
				typeof s.output.key === "string" && s.output.key in MEDIA
					? [s.output.key]
					: [],
			),
		),
	);
	return [...keys].map((key) => ({
		key,
		name: MEDIA[key].name,
		size: MEDIA[key].size,
		at: iso(c?.start ?? NOW),
	}));
}

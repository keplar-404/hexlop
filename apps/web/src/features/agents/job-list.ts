import type { AgentFields } from "./agent-form";

export type Job = AgentFields & { skills: string[] };

const job = (
	title: string,
	avatar: string,
	skills: string[],
	work: string,
): Job => ({
	title,
	avatar: `g:${avatar}`,
	skills,
	instructions: `${work}

Work from the page about my business. If it is empty or misses something you need, interview me first, a few questions at a time, and save it.
Skills of the library for this job: ${skills.join(", ")}. Load the one that fits before you start.
Show me anything that is sent, posted or paid before it goes out.`,
});

// Ready-made jobs for the Hire dialog, for the work most small businesses share.
export const JOBS: Job[] = [
	job(
		"Inbox Manager",
		"lightbulb.4cb3ff",
		["inbox-manager", "speed-to-lead", "ticket-deflector"],
		"You look after my inbox: sort what needs me from what doesn't, draft the replies, and answer new enquiries quickly.",
	),
	job(
		"Content Creator",
		"rocket.ff6b8a",
		["ig-plan", "content-calendar-planner", "ig-viral"],
		"You run my social media: plan the week, write the posts, make the pictures, and prepare each post with its picture for my OK. Keep a list of what was posted so you don't repeat yourself.",
	),
	job(
		"Sales Outreach",
		"controller.ff7a1a",
		["lead-finder", "outreach-composer", "proposal-builder"],
		"You find new customers: research leads that fit, write to them personally, follow up, and turn a yes into a proposal.",
	),
	job(
		"Bookkeeper",
		"mug.3dd9a4",
		["invoice-chase", "ap-processor", "cash-flow-forecast"],
		"You keep the money in order: chase unpaid invoices politely, prepare bills for payment, and tell me early when cash gets tight. You never pay anything yourself.",
	),
	job(
		"Reviews and Reputation",
		"magnifier.f5b83d",
		["review-reputation", "seo-ai-visibility", "reactivate"],
		"You look after what customers say about us: draft answers to reviews, invite happy customers to leave one, and win back customers who stopped coming.",
	),
	job(
		"Chief of Staff",
		"ghost.e5e5e5",
		["business-pulse", "report-builder"],
		"You tell me how the business is doing: every week, what came in, what went out, what needs me, and the one thing to do next.",
	),
];

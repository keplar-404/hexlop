import {
	MAX_MEMORY_CHARS,
	memoryFacts,
	readShared,
	replaceBusiness,
	replaceMemory,
} from "@repo/shared/memory";
import { defineMemory, defineMemoryProvider } from "eve/memory";
import { byPrincipal } from "eve/memory/scope";
import { defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import { appUserId, db } from "../lib/db";
import { modeOf } from "../lib/mode";

type Auth = Parameters<typeof appUserId>[0];
const userOf = (ctx: { session: { auth: { current: Auth } } }) =>
	appUserId(ctx.session.auth.current);

const profileMemory = defineMemoryProvider({
	recall: {
		async "turn.started"(ctx) {
			const userId = userOf(ctx);
			if (!userId) return null;
			const { content, business } = await readShared(db(), userId);
			const facts = memoryFacts(content);
			return {
				messages: [
					{
						id: "profile",
						content: facts.length
							? `What you remember about the user:\n${facts.map((f) => `- ${f}`).join("\n")}`
							: "You have nothing saved about the user yet.",
					},
					{
						id: "business",
						content: business
							? `The user's business, in their words. It is also the "Business context" and "voice profile" that skills ask for:\n${business}`
							: "The user has no business page yet. When a task or skill needs facts about their business or how they write, ask for them and save them with `profile__business`.",
					},
				],
			};
		},
	},
	async tools(ctx) {
		const userId = userOf(ctx);
		if (!userId || modeOf(ctx.session) === "plan") return null;
		return {
			// Rewrites all memory, so every call needs user approval.
			update: defineTool({
				description:
					"Replace the whole memory note with new text, one fact per line. Use it to correct, merge or remove facts. The user must approve each call.",
				inputSchema: z.object({ content: z.string().max(MAX_MEMORY_CHARS) }),
				label: { start: () => "Update what your agents remember about you" },
				approval: always(),
				async execute({ content }) {
					return { saved: await replaceMemory(db(), userId, content) };
				},
			}),
			business: defineTool({
				description:
					"Replace the page about the user's business that all their agents and skills work from: what it is and sells, prices, customers, area and hours, rules (discounts, refunds, what never to promise) and how the owner writes (greeting, sign-off, words they never use). Only what the user told you or showed you, never a guess, and no passwords or account numbers. Send the whole page. The user must approve each call.",
				inputSchema: z.object({
					content: z.string().max(MAX_MEMORY_CHARS),
				}),
				label: { start: () => "Update the page about your business" },
				approval: always(),
				async execute({ content }) {
					return { saved: await replaceBusiness(db(), userId, content) };
				},
			}),
		};
	},
});

export default defineMemory({
	description: "Remember stable facts and preferences about the user.",
	provider: profileMemory,
	scope: byPrincipal,
});

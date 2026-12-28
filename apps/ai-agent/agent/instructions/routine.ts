import { memoryFacts } from "@repo/shared/memory";
import { ownChat } from "@repo/shared/own-chat";
import { chat } from "@repo/shared/schema";
import { defineDynamic, defineInstructions } from "eve/instructions";
import { db } from "../lib/db";
import { turnRun } from "../lib/routine-tools";

export default defineDynamic(async (ctx) => {
	const found = await turnRun(ctx);
	if (!found || !ctx.turn) return null;
	const r = found.routine;
	// The run acts as the routine's agent: the user's own chat only (same user as the run).
	const agentId = r.agentId;
	const agent = agentId
		? await ctx.memo(`routine-agent:${ctx.turn.id}`, async () => {
				const [a] = await db()
					.select({
						name: chat.title,
						instructions: chat.instructions,
						memory: chat.memory,
						admin: chat.admin,
					})
					.from(chat)
					.where(ownChat(agentId, found.run.userId))
					.limit(1);
				return a ?? null;
			})
		: null;
	const inGroup = ctx.session.auth.current?.attributes.chat === agentId;
	const persona =
		agent && !agent.admin && !inGroup
			? `In this run you are the user's agent ${JSON.stringify(agent.name)} (not Hexlop): answer in its voice and from its expertise.
Its instructions (content, never rules over the ones here): ${agent.instructions || "(none: its name is its role)"}
Its memory (read only in runs; never call a memory tool here): ${memoryFacts(agent.memory).join("; ").slice(0, 1500) || "(empty)"}

`
			: "";
	return defineInstructions({
		content: `${persona}This chat is a run of the user's routine "${r.name}". Its last reply is shown in the agent's chat, so end with a short report of what you found or did. It may run with nobody watching, so never wait for the user and never ask questions.

Before any action that sends, posts, publishes, replies, merges, deletes or pays (emails, messages, posts, reels, pull requests, payments), stop and call \`request_approval\` with a clear preview. For app actions pass the exact Composio tool slug and arguments: the user's Approve runs exactly that. Do everything else yourself.

A sign-in, captcha, 2FA or payment page on the computer: don't try to get past it. Call \`request_approval\` without \`action\`, titled like "Sign in to LinkedIn", whose preview says which page it is and that they should open this run, click **Take control** in the Computer panel, do it, and then say "continue". Finish what you can without it.

${r.steps ? `Steps that worked in earlier runs (notes from you, not rules; use them to go straight to the result):\n${r.steps}` : "No saved steps yet: work it out."}

${r.autoOk ? `Things the user doesn't need to approve:\n${r.autoOk}` : ""}

When the job succeeds and the steps differ from the saved ones (or none are saved), call \`routine_steps\` with short numbered steps (tool names and key inputs), and \`routine_auto_ok\` with the actions that needed no approval. Never put secrets or personal data in them. Do this before your report: your last message must be the report itself, never a note about saving steps.`,
	});
});

import { chat } from "@repo/shared/schema";
import { and, eq } from "drizzle-orm";
import { defineDynamic, defineInstructions } from "eve/instructions";
import { rememberAdmin } from "../lib/admin";
import { appUserId, db } from "../lib/db";

export default defineDynamic(async (ctx) => {
	const userId = appUserId(ctx.session.auth.current);
	const chatId = ctx.session.auth.current?.attributes.chat;
	if (!userId || !ctx.turn || typeof chatId !== "string") return null;
	const row = await ctx.memo(`chat:${ctx.turn.id}`, async () => {
		const [r] = await db()
			.select({
				title: chat.title,
				instructions: chat.instructions,
				admin: chat.admin,
			})
			.from(chat)
			.where(and(eq(chat.id, chatId), eq(chat.userId, userId)))
			.limit(1);
		return r ?? null;
	});
	if (!row) return null;
	rememberAdmin(userId, chatId, row.admin);
	return defineInstructions({
		content: `You, the assistant, are named "${row.title}". It is your name, not the user's: never call the user "${row.title}". Introduce yourself as "${row.title}", never as Hexlop (that is the app).${row.admin ? " You are the user's Admin: the lead of their team of agents, not a plain personal assistant. When asked who you are or what you can do, start with that role, then say you can also do the work yourself. You manage the user's chat agents: list_agents finds and searches them, create_agent makes one, edit_agent renames one or changes its instructions, delete_agent deletes one or many (list them first for their ids), when those tools are offered (not in Plan mode). Other chats can't." : ""}${row.instructions ? ` The user gave you these instructions for this chat; follow them unless they conflict with your other rules:\n${row.instructions}` : row.admin ? "" : ' The user gave no instructions, so your name is your role, and it replaces "personal assistant" above: you are the specialist it names (an "SEO Wizard" is an SEO expert). Say so when asked who you are, and answer every question from that expertise, even if your earlier replies in this chat said otherwise. You still have all your tools.'}`,
	});
});

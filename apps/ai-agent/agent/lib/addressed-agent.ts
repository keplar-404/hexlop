import { chat } from "@repo/shared/schema";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "./db";

export type Agent = {
	id: string;
	title: string;
	admin: boolean;
	session: string | null;
};

// The user's agents and groups, Admin first. Routine runs have chats too; they aren't agents.
export const agentsOf = (userId: string): Promise<Agent[]> =>
	db()
		.select({
			id: chat.id,
			title: chat.title,
			admin: chat.admin,
			session: chat.eveSessionId,
		})
		.from(chat)
		.where(
			and(
				eq(chat.userId, userId),
				sql`not exists (select 1 from user_routine_run r where r.chat_id = ${chat.id})`,
			),
		)
		.orderBy(desc(chat.admin), desc(chat.updatedAt));

// The agent messages go to: the picked one, else Admin.
export const currentAgent = (agents: Agent[], agentId: string | null) =>
	agents.find((a) => a.id === agentId) ?? agents.find((a) => a.admin);

// "SEO Wizard: write a post" goes to SEO Wizard this once. Any other colon or comma is just text.
// The comma: how a voice note writes the pause after a name.
export function addressed(text: string, agents: Agent[]) {
	for (const form of [
		/^@?([^:\n]{1,200}):\s*([\s\S]+)$/,
		/^@?([^,\n]{1,200}),\s*([\s\S]+)$/,
	]) {
		const m = form.exec(text);
		const name = m?.[1].trim().toLowerCase();
		const agent = agents.find((a) => a.title.trim().toLowerCase() === name);
		if (m && agent) return { agent, text: m[2].trim() };
	}
	return null;
}

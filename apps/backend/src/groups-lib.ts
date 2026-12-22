import { agentGroup } from "@repo/shared/groups";
import { chat } from "@repo/shared/schema";
import { and, eq, inArray, notInArray, sql } from "drizzle-orm";
import { db } from "./db";

// The user's own agents among `ids`: not the Admin (always in), a group or a routine run.
export const ownAgents = (userId: string, ids: string[]) =>
	db
		.select({ id: chat.id, title: chat.title })
		.from(chat)
		.where(
			and(
				eq(chat.userId, userId),
				eq(chat.admin, false),
				inArray(chat.id, ids),
				notInArray(
					chat.id,
					db
						.select({ id: agentGroup.id })
						.from(agentGroup)
						.where(eq(agentGroup.userId, userId)),
				),
				sql`not exists (select 1 from user_routine_run r where r.chat_id = ${chat.id})`,
			),
		);

// Members are told apart by name (AS_MEMBER), so two with one name would share a helper.
export const sameName = (agents: { title: string }[]) =>
	agents.find((a, i) => agents.findIndex((b) => b.title === a.title) !== i)
		?.title;

export const mine = (userId: string, id: string) =>
	and(eq(agentGroup.id, id), eq(agentGroup.userId, userId));

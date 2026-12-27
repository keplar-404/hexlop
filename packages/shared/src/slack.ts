import { and, eq, sql } from "drizzle-orm";
import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import type { Db } from "./db";
import { decryptKey, encryptKey } from "./provider-keys";
import { chat } from "./schema";

export const slackApi = () =>
	process.env.SLACK_API_URL || "https://slack.com/api/";

// A Slack workspace Hexlop was added to, with the bot token Slack gave for it (sealed).
export const slackInstall = pgTable("slack_install", {
	teamId: text("team_id").primaryKey(),
	name: text("name").notNull(),
	token: text("token").notNull(),
	installedBy: text("installed_by").notNull(),
	createdAt: timestamp("created_at").defaultNow().notNull(),
});

// A Slack thread belongs to the person who started it: a session holds one user's data, never two's.
export const slackThread = pgTable("slack_thread", {
	// team:channel:thread
	id: text("id").primaryKey(),
	userId: text("user_id").notNull(),
	agentId: text("agent_id").references(() => chat.id, { onDelete: "set null" }),
	// Every eve session it had (one ends when idle): what was said is saved under these, not in the chat.
	sessions: text("sessions").array().notNull().default(sql`'{}'::text[]`),
	createdAt: timestamp("created_at").defaultNow().notNull(),
});

// One person in one workspace, as `messenger_link.external_id`.
export const slackUser = (teamId: string, userId: string) =>
	`${teamId}:${userId}`;

export async function saveInstall(
	db: Db,
	install: { teamId: string; name: string; token: string; installedBy: string },
) {
	const { teamId, name, installedBy } = install;
	const token = encryptKey(teamId, "slack", install.token);
	await db
		.insert(slackInstall)
		.values({ teamId, name, token, installedBy })
		.onConflictDoUpdate({
			target: slackInstall.teamId,
			set: { name, token, installedBy },
		});
}

export async function installToken(db: Db, teamId: string) {
	const [row] = await db
		.select({ token: slackInstall.token })
		.from(slackInstall)
		.where(eq(slackInstall.teamId, teamId));
	return row ? decryptKey(teamId, "slack", row.token) : null;
}

export const removeInstall = (db: Db, teamId: string) =>
	db.delete(slackInstall).where(eq(slackInstall.teamId, teamId));

// The thread's owner and agent. The first message decides both; two at once: one wins.
export async function claimThread(
	db: Db,
	id: string,
	first: { userId: string; agentId: string | null },
) {
	await db
		.insert(slackThread)
		.values({ id, ...first })
		.onConflictDoNothing();
	return threadOf(db, id);
}

export async function threadOf(db: Db, id: string) {
	const [row] = await db
		.select()
		.from(slackThread)
		.where(eq(slackThread.id, id));
	return row;
}

export const addThreadSession = (db: Db, id: string, sessionId: string) =>
	db
		.update(slackThread)
		.set({
			sessions: sql`array_append(${slackThread.sessions}, ${sessionId})`,
		})
		.where(
			and(
				eq(slackThread.id, id),
				sql`not ${sessionId} = any(${slackThread.sessions})`,
			),
		);

export const threadsOfAgent = (userId: string, agentId: string) =>
	and(eq(slackThread.userId, userId), eq(slackThread.agentId, agentId));

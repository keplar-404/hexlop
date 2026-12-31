// userId is the Neon Auth user id; no FK, Neon owns that schema.
import { sql } from "drizzle-orm";
import {
	bigint,
	boolean,
	index,
	integer,
	jsonb,
	pgTable,
	primaryKey,
	text,
	timestamp,
	uniqueIndex,
} from "drizzle-orm/pg-core";
import type { Size } from "./computer-sizes";

export const chat = pgTable(
	"chat",
	{
		id: text("id").primaryKey(),
		userId: text("user_id").notNull(),
		title: text("title").notNull(),
		instructions: text("instructions"),
		// This chat's agent's own memory; only its sessions read or write it.
		memory: text("memory").notNull().default(""),
		eveSessionId: text("eve_session_id").unique(),
		// Earlier sessions, oldest first: a session that ended (idle timeout) is replaced, and the
		// chat still shows those turns, steps and files from their saved events.
		pastSessions: text("past_sessions")
			.array()
			.notNull()
			.default(sql`'{}'::text[]`),
		admin: boolean("admin").default(false).notNull(),
		// Short ref like "g:ghost.ff7a1a.fluffy" (see avatar.ts); null = picked from the id.
		avatar: text("avatar"),
		createdAt: timestamp("created_at").defaultNow().notNull(),
		updatedAt: timestamp("updated_at")
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
	},
	(t) => [
		index("chat_userId_idx").on(t.userId),
		uniqueIndex("chat_one_admin_idx").on(t.userId).where(sql`${t.admin}`),
	],
);

export const agentEvent = pgTable(
	"agent_event",
	{
		sessionId: text("session_id").notNull(),
		line: integer("line").notNull(),
		index: integer("index").notNull(),
		userId: text("user_id"),
		type: text("type").notNull(),
		scope: jsonb("scope"),
		data: jsonb("data"),
		createdAt: timestamp("created_at").defaultNow().notNull(),
	},
	(t) => [
		primaryKey({ columns: [t.sessionId, t.line, t.index] }),
		// Small: only approval/question rows, for the sidebar's "needs you" count.
		index("agent_event_interaction_idx")
			.on(t.sessionId, sql`(${t.data}->>'interactionId')`)
			.where(sql`${t.type} in ('interaction.opened', 'interaction.settled')`),
		// One row per model call: finds the sessions whose old steps are due (chat-steps.ts).
		index("agent_event_steps_idx")
			.on(t.createdAt)
			.where(sql`${t.type} = 'model.started'`),
	],
);

export const agentMemory = pgTable("agent_memory", {
	userId: text("user_id").primaryKey(),
	content: text("content").notNull().default(""),
	// The user's business in their own words: what every agent and skill works from.
	business: text("business").notNull().default(""),
	updatedAt: timestamp("updated_at")
		.defaultNow()
		.$onUpdate(() => new Date())
		.notNull(),
});

export const userComputer = pgTable("user_computer", {
	userId: text("user_id").primaryKey(),
	sandboxId: text("sandbox_id").notNull(),
	// Only GET /api/me/computer hands this out, to the owner.
	streamPassword: text("stream_password").notNull(),
	// Never leaves the backend.
	streamKey: text("stream_key"),
	size: text("size").$type<Size>().notNull().default("4x8"),
	// Set while computer-resize.ts copies it to a new size; nothing else may use it until then.
	movingUntil: timestamp("moving_until"),
	createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const appCache = pgTable("app_cache", {
	key: text("key").primaryKey(),
	data: jsonb("data").notNull(),
	updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const rateLimit = pgTable("rate_limit", {
	key: text("key").primaryKey(),
	count: integer("count").notNull(),
	lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

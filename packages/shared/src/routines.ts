import {
	boolean,
	index,
	jsonb,
	pgTable,
	text,
	timestamp,
} from "drizzle-orm/pg-core";
import { REPEATS, type Repeat } from "./repeats";
import { chat } from "./schema";

export { REPEATS, type Repeat };
export const MAX_ROUTINES = 10;
export const MAX_PER_AGENT = 5;
export const MAX_NOTES = 2000;

export const routine = pgTable(
	"user_routine",
	{
		id: text("id").primaryKey(),
		userId: text("user_id").notNull(),
		name: text("name").notNull(),
		instructions: text("instructions").notNull(),
		startAt: text("start_at").notNull(),
		repeat: text("repeat").$type<Repeat>().notNull(),
		timezone: text("timezone").notNull(),
		nextRunAt: timestamp("next_run_at"),
		enabled: boolean("enabled").notNull().default(true),
		steps: text("steps").notNull().default(""),
		autoOk: text("auto_ok").notNull().default(""),
		// The agent (chat) the routine belongs to: runs act as it and show in its chat.
		agentId: text("agent_id").references(() => chat.id, {
			onDelete: "set null",
		}),
		createdAt: timestamp("created_at").defaultNow().notNull(),
	},
	(t) => [
		index("user_routine_user_idx").on(t.userId),
		index("user_routine_due_idx").on(t.nextRunAt),
		index("user_routine_agent_idx").on(t.agentId),
	],
);

export type RunStatus = "running" | "ok" | "failed" | "needs_you";
export const routineRun = pgTable(
	"user_routine_run",
	{
		id: text("id").primaryKey(),
		routineId: text("routine_id").notNull(),
		userId: text("user_id").notNull(),
		chatId: text("chat_id").notNull().unique(),
		sessionId: text("session_id").unique(),
		trigger: text("trigger")
			.$type<"schedule" | "test" | "agent" | "event">()
			.notNull(),
		status: text("status").$type<RunStatus>().notNull().default("running"),
		error: text("error"),
		startedAt: timestamp("started_at").defaultNow().notNull(),
		endedAt: timestamp("ended_at"),
	},
	(t) => [index("user_routine_run_routine_idx").on(t.routineId, t.startedAt)],
);

export type ApprovalAction = {
	tool: string;
	arguments: Record<string, unknown>;
};
export type ApprovalStatus =
	| "pending"
	| "approved"
	| "cancelled"
	| "done"
	| "failed";
export const routineApproval = pgTable(
	"user_routine_approval",
	{
		id: text("id").primaryKey(),
		userId: text("user_id").notNull(),
		routineId: text("routine_id").notNull(),
		runId: text("run_id").notNull(),
		chatId: text("chat_id").notNull(),
		title: text("title").notNull(),
		summary: text("summary").notNull(),
		preview: text("preview").notNull(),
		action: jsonb("action").$type<ApprovalAction | null>(),
		status: text("status").$type<ApprovalStatus>().notNull().default("pending"),
		result: text("result"),
		createdAt: timestamp("created_at").defaultNow().notNull(),
		decidedAt: timestamp("decided_at"),
	},
	(t) => [index("user_routine_approval_user_idx").on(t.userId, t.status)],
);

// Stale drafts can't be approved.
export const APPROVAL_TTL_MS = 7 * 24 * 60 * 60_000;

const NEEDS_USER =
	/(^|_)(SEND|REPLY|FORWARD|POST|PUBLISH|SHARE|INVITE|MERGE|DELETE|REMOVE|TRASH|TRANSFER|PAY|CHARGE|REFUND|TWEET|RETWEET|COMMENT|REVIEW|APPROVE|CLOSE|ARCHIVE|BAN|KICK)(_|$)/;
export const needsUser = (slug: string) => NEEDS_USER.test(slug.toUpperCase());

export function slugsIn(input: unknown): string[] {
	if (!input || typeof input !== "object") return [];
	const i = input as { tools?: unknown; tool?: unknown };
	const out: string[] = [];
	if (typeof i.tool === "string") out.push(i.tool);
	if (Array.isArray(i.tools))
		for (const t of i.tools)
			if (t && typeof t === "object" && "tool_slug" in t)
				out.push(String((t as { tool_slug: unknown }).tool_slug));
	return out;
}

// ---- Time
// ---- Queries
// Why a new routine can't be added to this agent, or null. Spam guard: per user and per agent.
// The database's own cap (migration 0028) refused a parallel insert: its message, else null.
// A routine's agent: one of the user's own agent or group chats, never a run's chat.
// A group's routine runs as the group: its Admin hands work to the members.

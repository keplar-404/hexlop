import {
	and,
	asc,
	desc,
	eq,
	gt,
	isNotNull,
	isNull,
	or,
	sql,
} from "drizzle-orm";
import {
	boolean,
	index,
	pgTable,
	serial,
	text,
	timestamp,
	uniqueIndex,
} from "drizzle-orm/pg-core";
import type { Db } from "./db";
import { chat } from "./schema";

// A meeting an agent was sent to. The row is made before the bot, so a repeated call can't send two.
export const meeting = pgTable(
	"meeting",
	{
		id: text("id").primaryKey(),
		// The meeting service's id, null until it made the bot.
		botId: text("bot_id").unique(),
		userId: text("user_id").notNull(),
		// Whose agent it is. Null once that chat is deleted: the bot must still be ended and paid for.
		chatId: text("chat_id").references(() => chat.id, { onDelete: "set null" }),
		url: text("url").notNull(),
		// The agent's name in the meeting.
		name: text("name").notNull(),
		// What the owner lets it know and tell there.
		brief: text("brief").notNull(),
		// False: it only listens and takes notes.
		speaks: boolean("speaks").default(true).notNull(),
		model: text("model"),
		timezone: text("timezone").notNull(),
		// When it was told to go; what it costs counts from here.
		startsAt: timestamp("starts_at").defaultNow().notNull(),
		// Null while it waits for somebody to let it in.
		joinedAt: timestamp("joined_at"),
		// The bot has left by then, whatever happens.
		until: timestamp("until").notNull(),
		createdAt: timestamp("created_at").defaultNow().notNull(),
		endedAt: timestamp("ended_at"),
	},
	(t) => [
		index("meeting_user_idx").on(t.userId, t.createdAt),
		uniqueIndex("meeting_live_idx")
			.on(t.userId, t.url)
			.where(sql`ended_at is null`),
	],
);

// What was said and written, as it happens.
export const meetingLine = pgTable(
	"meeting_line",
	{
		id: serial("id").primaryKey(),
		meetingId: text("meeting_id")
			.notNull()
			.references(() => meeting.id, { onDelete: "cascade" }),
		// "them", "you" (the agent), or "note": what the owner's chat wants said there.
		who: text("who", { enum: ["them", "you", "note"] })
			.notNull()
			.default("them"),
		text: text("text").notNull(),
		at: timestamp("at").defaultNow().notNull(),
	},
	(t) => [index("meeting_line_meeting_idx").on(t.meetingId, t.id)],
);

export type Meeting = typeof meeting.$inferSelect;

export async function meetingById(db: Db, id: string) {
	const [row] = await db.select().from(meeting).where(eq(meeting.id, id));
	return row;
}

// The user's meeting by id, or the latest one a bot was made for (a refused link isn't one).
export async function ownMeeting(db: Db, userId: string, id?: string) {
	const [row] = await db
		.select()
		.from(meeting)
		.where(
			and(
				eq(meeting.userId, userId),
				id ? eq(meeting.id, id) : isNotNull(meeting.botId),
			),
		)
		.orderBy(desc(meeting.createdAt))
		.limit(1);
	return row;
}

// Booked, waiting to be let in, or running.
export const openMeetings = (db: Db, userId: string) =>
	db
		.select()
		.from(meeting)
		.where(and(eq(meeting.userId, userId), isNull(meeting.endedAt)))
		.orderBy(asc(meeting.startsAt));

export const linesOf = (db: Db, meetingId: string) =>
	db
		.select({
			id: meetingLine.id,
			who: meetingLine.who,
			text: meetingLine.text,
			at: meetingLine.at,
		})
		.from(meetingLine)
		.where(eq(meetingLine.meetingId, meetingId))
		// Words are written down a moment after they are said, so the id isn't the order.
		.orderBy(asc(meetingLine.at), asc(meetingLine.id));

// What the owner's chat wants said, newer than the last one the talk took.
export const notesAfter = (db: Db, meetingId: string, id: number) =>
	db
		.select({ id: meetingLine.id, text: meetingLine.text })
		.from(meetingLine)
		.where(
			and(
				eq(meetingLine.meetingId, meetingId),
				eq(meetingLine.who, "note"),
				gt(meetingLine.id, id),
			),
		)
		.orderBy(asc(meetingLine.id));

// Notes are kept 30 days, or until the agent they belong to is deleted.
export const deleteOldMeetings = (db: Db) =>
	db
		.delete(meeting)
		.where(
			and(
				isNotNull(meeting.endedAt),
				or(
					isNull(meeting.chatId),
					sql`${meeting.endedAt} < now() - interval '30 days'`,
				),
			),
		);

import { createHash, randomBytes } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import {
	jsonb,
	pgTable,
	primaryKey,
	text,
	timestamp,
	uniqueIndex,
} from "drizzle-orm/pg-core";
import type { Db } from "./db";
import { appCache, chat } from "./schema";

export type Messenger = "telegram" | "slack";

// What the website sends with each message next to the chat model; unset = the default.
export type Picks = Partial<
	Record<"reasoning" | "image" | "video" | "music" | "vision", string>
>;

// One person's Telegram (or Slack) account, joined to their Hexlop account.
export const messengerLink = pgTable(
	"messenger_link",
	{
		provider: text("provider").$type<Messenger>().notNull(),
		// Telegram: the user's id, which is also their private chat's id.
		externalId: text("external_id").notNull(),
		userId: text("user_id").notNull(),
		name: text("name").notNull(),
		// The agent their messages go to; null = the Admin agent.
		agentId: text("agent_id").references(() => chat.id, {
			onDelete: "set null",
		}),
		mode: text("mode")
			.$type<"ask" | "plan" | "full">()
			.notNull()
			.default("ask"),
		model: text("model"),
		picks: jsonb("picks").$type<Picks>().notNull().default({}),
		// From the browser when linking: messengers don't tell it, and routines need it.
		timezone: text("timezone").notNull().default("UTC"),
		createdAt: timestamp("created_at").defaultNow().notNull(),
	},
	(t) => [
		primaryKey({ columns: [t.provider, t.externalId] }),
		uniqueIndex("messenger_link_user_idx").on(t.userId, t.provider),
	],
);
export type Link = typeof messengerLink.$inferSelect;

const CODE_MINUTES = 10;
const keyOf = (code: string) =>
	`link:${createHash("sha256").update(code).digest("hex")}`;

type Owner = { userId: string; email: string; timezone: string };

// A one-time code that proves "this browser is signed in as me" to the messenger. Only its hash is kept.
export async function newLinkCode(db: Db, owner: Owner) {
	const code = randomBytes(24).toString("base64url");
	await db
		.delete(appCache)
		.where(
			sql`${appCache.key} like 'link:%' and ${appCache.updatedAt} < now() - make_interval(mins => ${CODE_MINUTES})`,
		);
	await db.insert(appCache).values({ key: keyOf(code), data: owner });
	return code;
}

// Deleted as it is read, so a code works once.
export async function takeLinkCode(db: Db, code: string) {
	const [row] = await db
		.delete(appCache)
		.where(
			and(
				eq(appCache.key, keyOf(code)),
				sql`${appCache.updatedAt} > now() - make_interval(mins => ${CODE_MINUTES})`,
			),
		)
		.returning({ data: appCache.data });
	return row ? (row.data as Owner) : null;
}

// One messenger account per user and one user per messenger account: a new link replaces both old ones.
export async function saveLink(
	db: Db,
	link: Pick<Link, "provider" | "externalId" | "userId" | "name" | "timezone">,
) {
	const { provider, externalId, userId, name, timezone } = link;
	await db
		.delete(messengerLink)
		.where(
			and(
				eq(messengerLink.provider, provider),
				sql`(${messengerLink.externalId} = ${externalId} or ${messengerLink.userId} = ${userId})`,
			),
		);
	await db
		.insert(messengerLink)
		.values({ provider, externalId, userId, name, timezone });
}

export async function linkOf(db: Db, provider: Messenger, externalId: string) {
	const [row] = await db
		.select()
		.from(messengerLink)
		.where(
			and(
				eq(messengerLink.provider, provider),
				eq(messengerLink.externalId, externalId),
			),
		)
		.limit(1);
	return row;
}

export async function linksOfUser(db: Db, userId: string) {
	return db
		.select()
		.from(messengerLink)
		.where(eq(messengerLink.userId, userId));
}

export const unlink = (db: Db, provider: Messenger, userId: string) =>
	db
		.delete(messengerLink)
		.where(
			and(
				eq(messengerLink.provider, provider),
				eq(messengerLink.userId, userId),
			),
		);

// Enough of the address to recognise your own account, not enough to learn someone else's.
export const maskEmail = (email: string) =>
	email.replace(/^(.{1,2})[^@]*/, "$1•••");

import {
	index,
	jsonb,
	pgTable,
	primaryKey,
	text,
	timestamp,
} from "drizzle-orm/pg-core";
import type { AvatarDefinition } from "open-bot-avatar";

export const userSkill = pgTable(
	"user_skill",
	{
		userId: text("user_id").notNull(),
		name: text("name").notNull(),
		description: text("description").notNull(),
		prefix: text("prefix").notNull(),
		files: jsonb("files")
			.$type<{ path: string; size: number; type: string }[]>()
			.notNull(),
		createdAt: timestamp("created_at").defaultNow().notNull(),
	},
	(t) => [primaryKey({ columns: [t.userId, t.name] })],
);

export const userMcp = pgTable(
	"user_mcp",
	{
		userId: text("user_id").notNull(),
		name: text("name").notNull(),
		url: text("url").notNull(),
		// Free plan: one toolkit per URL is shared, so slugs can repeat.
		slug: text("slug").notNull(),
		auth: text("auth").$type<"none" | "key" | "oauth">().notNull(),
		createdAt: timestamp("created_at").defaultNow().notNull(),
	},
	(t) => [
		primaryKey({ columns: [t.userId, t.name] }),
		index("user_mcp_slug_idx").on(t.slug),
	],
);

export const userProviderKey = pgTable(
	"user_provider_key",
	{
		userId: text("user_id").notNull(),
		provider: text("provider").notNull(),
		sealed: text("sealed").notNull(),
		hint: text("hint").notNull(),
		config: jsonb("config")
			.$type<Record<string, string | number | string[]>>()
			.notNull()
			.default({}),
		createdAt: timestamp("created_at").defaultNow().notNull(),
	},
	(t) => [primaryKey({ columns: [t.userId, t.provider] })],
);

// Custom avatar shapes (generated or imported), stored once per user by content id.
export const userAvatar = pgTable(
	"user_avatar",
	{
		userId: text("user_id").notNull(),
		id: text("id").notNull(),
		definition: jsonb("definition").$type<AvatarDefinition>().notNull(),
		createdAt: timestamp("created_at").defaultNow().notNull(),
	},
	(t) => [primaryKey({ columns: [t.userId, t.id] })],
);

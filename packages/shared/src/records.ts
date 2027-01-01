import {
	index,
	jsonb,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
} from "drizzle-orm/pg-core";

// What a business keeps track of (customers, leads, jobs, posts…), shared by all of a user's agents and runs.
export const MAX_RECORDS = 5_000;
export const MAX_BATCH = 50;
export const PAGE = 50;
// One record's details as JSON; keeps a routine that adds a field each run from growing it for ever.
export const MAX_DETAILS = 20_000;
// What makes two names the same record.
export const keyOf = (name: string) => name.trim().toLowerCase();

// What one look gives a model, as JSON: 50 large records are far more than a chat can hold.
const MAX_FOUND = 40_000;

// The first ones that fit together; always one, so reading on never stands still.
export const fitting = <T>(rows: T[]) => {
	let used = 0;
	return rows.filter((r, i) => {
		used += JSON.stringify(r).length;
		return i === 0 || used <= MAX_FOUND;
	});
};

export const record = pgTable(
	"business_record",
	{
		id: text("id").primaryKey(),
		userId: text("user_id").notNull(),
		// A word the user or agent chose: customer, lead, job, post…
		kind: text("kind").notNull(),
		name: text("name").notNull(),
		// The name in small letters: saving "ana's bakery" again updates "Ana's Bakery".
		key: text("key").notNull(),
		status: text("status"),
		// A day (YYYY-MM-DD) something must happen: a follow-up, a delivery, a post.
		due: text("due"),
		details: jsonb("details")
			.$type<Record<string, string>>()
			.notNull()
			.default({}),
		createdAt: timestamp("created_at").defaultNow().notNull(),
		updatedAt: timestamp("updated_at").defaultNow().notNull(),
	},
	(t) => [
		uniqueIndex("business_record_key").on(t.userId, t.kind, t.key),
		index("business_record_due_idx").on(t.userId, t.due),
	],
);

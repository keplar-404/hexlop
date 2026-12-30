// The user's library: files read into passages that can be searched, and the graph made from them.
import { sql } from "drizzle-orm";
import {
	boolean,
	customType,
	halfvec,
	index,
	integer,
	jsonb,
	pgTable,
	primaryKey,
	text,
	timestamp,
	uniqueIndex,
} from "drizzle-orm/pg-core";
import type { Block, Mark } from "./library-split";

export type FileStatus =
	| "uploading"
	| "working"
	| "ready"
	| "locked" // needs a password
	| "paused" // out of credits
	| "failed";

export const libraryFile = pgTable(
	"library_file",
	{
		id: text("id").primaryKey(),
		userId: text("user_id").notNull(),
		name: text("name").notNull(),
		type: text("type").notNull(),
		size: integer("size").notNull(),
		// R2's checksum of the bytes: the same file twice is read once.
		hash: text("hash"),
		// Office files are shown as the PDF we made from them.
		viewKey: text("view_key"),
		status: text("status").$type<FileStatus>().notNull().default("uploading"),
		note: text("note"),
		pages: integer("pages").notNull().default(0),
		pagesDone: integer("pages_done").notNull().default(0),
		// Pages nobody could read: shown to the user and told to the agent.
		gaps: integer("gaps").array().notNull().default(sql`'{}'::integer[]`),
		graphed: boolean("graphed").notNull().default(false),
		createdAt: timestamp("created_at").defaultNow().notNull(),
	},
	(t) => [index("library_file_user_idx").on(t.userId, t.createdAt)],
);

export type JobStep = "open" | "read" | "index" | "embed" | "facts";
const ofFile = () =>
	text("file_id")
		.notNull()
		.references(() => libraryFile.id, { onDelete: "cascade" });

// One small piece of work. The id says what it is, so the same piece is never queued or charged twice.
export const libraryJob = pgTable(
	"library_job",
	{
		id: text("id").primaryKey(),
		fileId: ofFile(),
		userId: text("user_id").notNull(),
		step: text("step").$type<JobStep>().notNull(),
		from: integer("from_n").notNull().default(0),
		count: integer("count").notNull().default(0),
		callId: text("call_id"),
		result: jsonb("result").$type<Block[]>(),
		status: text("status")
			.$type<"todo" | "done" | "paused">()
			.notNull()
			.default("todo"),
		tries: integer("tries").notNull().default(0),
		runAt: timestamp("run_at").defaultNow().notNull(),
	},
	(t) => [
		index("library_job_due_idx").on(t.runAt).where(sql`${t.status} = 'todo'`),
		index("library_job_file_idx").on(t.fileId, t.step),
	],
);

const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });
export const VECTOR_SIZE = 1024;

export const libraryPassage = pgTable(
	"library_passage",
	{
		fileId: ofFile(),
		// Its place in the file; `<file id>/<n>` is what a source chip opens.
		n: integer("n").notNull(),
		userId: text("user_id").notNull(),
		page: integer("page").notNull(),
		heading: text("heading").notNull(),
		text: text("text").notNull(),
		marks: jsonb("marks").$type<Mark[]>().notNull(),
		// The two readers disagreed: the agent is told to double-check it.
		unsure: boolean("unsure").notNull().default(false),
		embedding: halfvec("embedding", { dimensions: VECTOR_SIZE }),
		// "simple": files come in any language, and names must match exactly.
		words: tsvector("words").generatedAlwaysAs(
			sql`to_tsvector('simple', heading || ' ' || text)`,
		),
	},
	(t) => [
		primaryKey({ columns: [t.fileId, t.n] }),
		index("library_passage_user_idx").on(t.userId),
		index("library_passage_words_idx").using("gin", t.words),
	],
);

export const libraryNode = pgTable(
	"library_node",
	{
		id: text("id").primaryKey(),
		userId: text("user_id").notNull(),
		name: text("name").notNull(),
		// The name in one spelling (library-facts.ts): "ACME Ltd." and "Acme Ltd" are one dot.
		norm: text("norm").notNull(),
		kind: text("kind").notNull(),
	},
	(t) => [uniqueIndex("library_node_one_idx").on(t.userId, t.norm, t.kind)],
);

// "from label to", said in passage `n`. No `from`: the file itself mentions `to`.
export const libraryLink = pgTable(
	"library_link",
	{
		id: text("id").primaryKey(),
		userId: text("user_id").notNull(),
		from: text("from_id").references(() => libraryNode.id, {
			onDelete: "cascade",
		}),
		to: text("to_id")
			.notNull()
			.references(() => libraryNode.id, { onDelete: "cascade" }),
		label: text("label").notNull(),
		fileId: ofFile(),
		n: integer("n").notNull(),
	},
	(t) => [
		index("library_link_user_idx").on(t.userId),
		index("library_link_from_idx").on(t.from),
		index("library_link_to_idx").on(t.to),
		index("library_link_file_idx").on(t.fileId),
	],
);

export const libraryPrefix = (userId: string, fileId: string) =>
	`u/${encodeURIComponent(userId)}/l/${fileId}/`;
export const libraryKey = (f: { userId: string; id: string; name: string }) =>
	libraryPrefix(f.userId, f.id) + encodeURIComponent(f.name);

-- Vectors for the library search (pgvector).
CREATE EXTENSION IF NOT EXISTS vector;
--> statement-breakpoint
CREATE TABLE "library_file" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"size" integer NOT NULL,
	"hash" text,
	"view_key" text,
	"status" text DEFAULT 'uploading' NOT NULL,
	"note" text,
	"pages" integer DEFAULT 0 NOT NULL,
	"pages_done" integer DEFAULT 0 NOT NULL,
	"gaps" integer[] DEFAULT '{}'::integer[] NOT NULL,
	"graphed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "library_job" (
	"id" text PRIMARY KEY NOT NULL,
	"file_id" text NOT NULL,
	"user_id" text NOT NULL,
	"step" text NOT NULL,
	"from_n" integer DEFAULT 0 NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"call_id" text,
	"result" jsonb,
	"status" text DEFAULT 'todo' NOT NULL,
	"tries" integer DEFAULT 0 NOT NULL,
	"run_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "library_link" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"from_id" text,
	"to_id" text NOT NULL,
	"label" text NOT NULL,
	"file_id" text NOT NULL,
	"n" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "library_node" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"norm" text NOT NULL,
	"kind" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "library_passage" (
	"file_id" text NOT NULL,
	"n" integer NOT NULL,
	"user_id" text NOT NULL,
	"page" integer NOT NULL,
	"heading" text NOT NULL,
	"text" text NOT NULL,
	"marks" jsonb NOT NULL,
	"unsure" boolean DEFAULT false NOT NULL,
	"embedding" halfvec(1024),
	"words" "tsvector" GENERATED ALWAYS AS (to_tsvector('simple', heading || ' ' || text)) STORED,
	CONSTRAINT "library_passage_file_id_n_pk" PRIMARY KEY("file_id","n")
);
--> statement-breakpoint
ALTER TABLE "library_job" ADD CONSTRAINT "library_job_file_id_library_file_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."library_file"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_link" ADD CONSTRAINT "library_link_from_id_library_node_id_fk" FOREIGN KEY ("from_id") REFERENCES "public"."library_node"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_link" ADD CONSTRAINT "library_link_to_id_library_node_id_fk" FOREIGN KEY ("to_id") REFERENCES "public"."library_node"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_link" ADD CONSTRAINT "library_link_file_id_library_file_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."library_file"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_passage" ADD CONSTRAINT "library_passage_file_id_library_file_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."library_file"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "library_file_user_idx" ON "library_file" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "library_job_due_idx" ON "library_job" USING btree ("run_at") WHERE "library_job"."status" = 'todo';--> statement-breakpoint
CREATE INDEX "library_job_file_idx" ON "library_job" USING btree ("file_id","step");--> statement-breakpoint
CREATE INDEX "library_link_user_idx" ON "library_link" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "library_link_from_idx" ON "library_link" USING btree ("from_id");--> statement-breakpoint
CREATE INDEX "library_link_to_idx" ON "library_link" USING btree ("to_id");--> statement-breakpoint
CREATE INDEX "library_link_file_idx" ON "library_link" USING btree ("file_id");--> statement-breakpoint
CREATE UNIQUE INDEX "library_node_one_idx" ON "library_node" USING btree ("user_id","norm","kind");--> statement-breakpoint
CREATE INDEX "library_passage_user_idx" ON "library_passage" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "library_passage_words_idx" ON "library_passage" USING gin ("words");
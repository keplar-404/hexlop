CREATE TABLE "meeting" (
	"id" text PRIMARY KEY NOT NULL,
	"bot_id" text,
	"user_id" text NOT NULL,
	"chat_id" text,
	"url" text NOT NULL,
	"name" text NOT NULL,
	"brief" text NOT NULL,
	"model" text,
	"timezone" text NOT NULL,
	"voice" text,
	"until" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"ended_at" timestamp,
	CONSTRAINT "meeting_bot_id_unique" UNIQUE("bot_id")
);
--> statement-breakpoint
CREATE TABLE "meeting_line" (
	"id" serial PRIMARY KEY NOT NULL,
	"meeting_id" text NOT NULL,
	"text" text NOT NULL,
	"at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "meeting" ADD CONSTRAINT "meeting_chat_id_chat_id_fk" FOREIGN KEY ("chat_id") REFERENCES "public"."chat"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meeting_line" ADD CONSTRAINT "meeting_line_meeting_id_meeting_id_fk" FOREIGN KEY ("meeting_id") REFERENCES "public"."meeting"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "meeting_user_idx" ON "meeting" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "meeting_live_idx" ON "meeting" USING btree ("user_id","url") WHERE ended_at is null;--> statement-breakpoint
CREATE INDEX "meeting_line_meeting_idx" ON "meeting_line" USING btree ("meeting_id","id");
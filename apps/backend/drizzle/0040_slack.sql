CREATE TABLE "slack_install" (
	"team_id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"token" text NOT NULL,
	"installed_by" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "slack_thread" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"agent_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "slack_thread" ADD CONSTRAINT "slack_thread_agent_id_chat_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."chat"("id") ON DELETE set null ON UPDATE no action;
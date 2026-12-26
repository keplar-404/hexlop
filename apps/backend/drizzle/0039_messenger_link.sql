CREATE TABLE "messenger_link" (
	"provider" text NOT NULL,
	"external_id" text NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"agent_id" text,
	"mode" text DEFAULT 'ask' NOT NULL,
	"model" text,
	"timezone" text DEFAULT 'UTC' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "messenger_link_provider_external_id_pk" PRIMARY KEY("provider","external_id")
);
--> statement-breakpoint
ALTER TABLE "messenger_link" ADD CONSTRAINT "messenger_link_agent_id_chat_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."chat"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "messenger_link_user_idx" ON "messenger_link" USING btree ("user_id","provider");
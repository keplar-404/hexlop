ALTER TABLE "user_routine" ADD COLUMN "agent_id" text;--> statement-breakpoint
ALTER TABLE "user_routine" ADD CONSTRAINT "user_routine_agent_id_chat_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."chat"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "user_routine_agent_idx" ON "user_routine" USING btree ("agent_id");--> statement-breakpoint
-- Existing routines belong to the user's Admin chat.
UPDATE "user_routine" r SET "agent_id" = (SELECT c."id" FROM "chat" c WHERE c."user_id" = r."user_id" AND c."admin" LIMIT 1) WHERE r."agent_id" IS NULL;

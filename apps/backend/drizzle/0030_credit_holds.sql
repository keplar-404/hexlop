CREATE TABLE "credit_hold" (
	"id" text PRIMARY KEY NOT NULL,
	"owner" text NOT NULL,
	"user_id" text NOT NULL,
	"amount" integer NOT NULL,
	"expires_at" timestamp NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_credit" ADD COLUMN "held" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX "credit_hold_owner_idx" ON "credit_hold" USING btree ("owner");--> statement-breakpoint
CREATE INDEX "credit_hold_user_idx" ON "credit_hold" USING btree ("user_id","expires_at");
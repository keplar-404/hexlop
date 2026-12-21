CREATE TABLE "credit_ledger" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"delta" integer NOT NULL,
	"reason" text NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_credit" (
	"user_id" text PRIMARY KEY NOT NULL,
	"plan" text DEFAULT 'basic' NOT NULL,
	"monthly" integer NOT NULL,
	"extra" integer DEFAULT 0 NOT NULL,
	"period_end" timestamp NOT NULL,
	"computer_paid_until" timestamp
);
--> statement-breakpoint
CREATE INDEX "credit_ledger_user_idx" ON "credit_ledger" USING btree ("user_id","created_at");
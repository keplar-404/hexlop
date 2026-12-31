CREATE TABLE "business_record" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"key" text NOT NULL,
	"status" text,
	"due" text,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_routine" ADD COLUMN "days" integer[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_routine" ADD COLUMN "times" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "business_record_key" ON "business_record" USING btree ("user_id","kind","key");--> statement-breakpoint
CREATE INDEX "business_record_due_idx" ON "business_record" USING btree ("user_id","due");
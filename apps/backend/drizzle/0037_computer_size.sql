ALTER TABLE "user_computer" ADD COLUMN "size" text DEFAULT '4x8' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_computer" ADD COLUMN "moving_until" timestamp;
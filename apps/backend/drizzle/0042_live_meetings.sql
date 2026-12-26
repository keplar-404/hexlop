ALTER TABLE "meeting" ADD COLUMN "starts_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "meeting" ADD COLUMN "joined_at" timestamp;--> statement-breakpoint
ALTER TABLE "meeting_line" ADD COLUMN "who" text DEFAULT 'them' NOT NULL;--> statement-breakpoint
ALTER TABLE "meeting" DROP COLUMN "voice";
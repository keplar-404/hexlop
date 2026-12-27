ALTER TABLE "billing_subscription" ADD COLUMN "ending" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "slack_thread" ADD COLUMN "sessions" text[] DEFAULT '{}'::text[] NOT NULL;
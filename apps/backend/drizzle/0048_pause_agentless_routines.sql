-- Routines whose agent was deleted before their deletion went along with it: they ran on where no list shows them.
UPDATE "user_routine" SET "enabled" = false, "next_run_at" = NULL WHERE "agent_id" IS NULL;

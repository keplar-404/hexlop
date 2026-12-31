import { defineConfig } from "drizzle-kit";

// Neon: migrations use the direct (unpooled) connection.
if (!process.env.DATABASE_URL_UNPOOLED) {
	throw new Error(
		"DATABASE_URL_UNPOOLED is not set: fill the root .env and run `bun run db:migrate` in the root",
	);
}

export default defineConfig({
	schema: [
		"../../packages/shared/src/schema.ts",
		"../../packages/shared/src/schema-user.ts",
		"../../packages/shared/src/routines.ts",
		"../../packages/shared/src/routine-triggers.ts",
		"../../packages/shared/src/groups.ts",
		"../../packages/shared/src/credits.ts",
		"../../packages/shared/src/credit-holds.ts",
		"../../packages/shared/src/billing.ts",
		"../../packages/shared/src/messengers.ts",
		"../../packages/shared/src/slack.ts",
		"../../packages/shared/src/meetings.ts",
		"../../packages/shared/src/library.ts",
		"../../packages/shared/src/records.ts",
	],
	// push only touches these tables
	tablesFilter: [
		"rate_limit",
		"chat",
		"agent_event",
		"agent_memory",
		"app_cache",
		"user_skill",
		"user_mcp",
		"user_provider_key",
		"user_routine",
		"user_routine_run",
		"user_routine_approval",
		"user_routine_trigger",
		"user_group",
		"user_group_member",
		"user_avatar",
		"user_credit",
		"credit_ledger",
		"credit_hold",
		"billing_payment",
		"billing_subscription",
		"messenger_link",
		"slack_install",
		"slack_thread",
		"meeting",
		"meeting_line",
		"library_file",
		"library_job",
		"library_passage",
		"library_node",
		"library_link",
		"business_record",
	],
	out: "./drizzle",
	dialect: "postgresql",
	dbCredentials: { url: process.env.DATABASE_URL_UNPOOLED },
});

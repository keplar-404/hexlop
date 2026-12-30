// Skipped unless TEST_DATABASE_URL; use a throwaway Neon branch, never production.
import { afterAll, describe, expect, test } from "bun:test";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"agent cleanup on the computer (TEST_DATABASE_URL)",
	async () => {
		process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
		const { db, pool } = await import("../src/db");
		const { sweepAgentUsers } = await import("@repo/shared/agent-users");
		const { agentName } = await import("@repo/shared/computer");
		const slack = await import("@repo/shared/slack");
		const { eq } = await import("drizzle-orm");
		const user = crypto.randomUUID();
		afterAll(async () => {
			await db
				.delete(slack.slackThread)
				.where(eq(slack.slackThread.userId, user));
			await pool.end();
		});

		test("the agent of a Slack thread's live session is kept", async () => {
			const thread = `T:C:${user}`;
			await slack.claimThread(db, thread, { userId: user, agentId: null });
			// A thread with no session yet must add nothing.
			await slack.claimThread(db, `${thread}-new`, {
				userId: user,
				agentId: null,
			});
			for (const s of [`${user}-old`, `${user}-live`])
				await slack.addThreadSession(db, thread, s);
			let keep = "";
			const computer = {
				files: {
					write: async (path: string, text: string) => {
						if (path === "/tmp/hexlop-keep") keep = text;
					},
				},
				commands: { run: async () => ({ stdout: "" }) },
			};
			await sweepAgentUsers(
				db,
				user,
				computer as unknown as Parameters<typeof sweepAgentUsers>[2],
			);
			expect(keep.trim().split("\n")).toEqual([agentName(`${user}-live`)]);
		});
	},
);

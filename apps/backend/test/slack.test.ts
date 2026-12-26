// Skipped unless TEST_DATABASE_URL; use a throwaway Neon branch, never production.
import { afterAll, describe, expect, test } from "bun:test";
import { routesSetup } from "./routes-setup";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"Slack sign-in (TEST_DATABASE_URL)",
	async () => {
		const team = `T-${crypto.randomUUID()}`;
		const fake = Bun.serve({
			port: 0,
			fetch: () =>
				Response.json({
					ok: true,
					access_token: "xoxb-secret",
					team: { id: team, name: "Acme" },
					authed_user: { id: "U1" },
				}),
		});
		process.env.SLACK_API_URL = `http://localhost:${fake.port}/`;
		process.env.SLACK_CLIENT_ID = "id";
		process.env.SLACK_CLIENT_SECRET = "secret";
		const { cleanup, db, users, as } = await routesSetup();
		const slack = await import("@repo/shared/slack");
		const { linkOf, messengerLink } = await import("@repo/shared/messengers");
		const { eq, inArray } = await import("drizzle-orm");
		const [ann, bob] = users;
		afterAll(async () => {
			await db
				.delete(messengerLink)
				.where(inArray(messengerLink.userId, users));
			await slack.removeInstall(db, team);
			await db
				.delete(slack.slackThread)
				.where(inArray(slack.slackThread.userId, users));
			fake.stop();
			await cleanup();
		});
		const post = (user: string, path: string, body: object) =>
			as(user, `/api/me/messengers/${path}`, {
				method: "POST",
				body: JSON.stringify(body),
			});
		const start = async (user: string) => {
			const res = await post(user, "slack", { timezone: "UTC", add: true });
			const { url } = (await res.json()) as { url: string };
			return new URL(url).searchParams.get("state");
		};

		test("only the person who started can finish, and once", async () => {
			const stolen = await start(ann);
			const theft = await post(bob, "slack/finish", {
				code: "c",
				state: stolen,
			});
			expect(theft.status).toBe(400);
			const state = await start(ann);
			const done = await post(ann, "slack/finish", { code: "c", state });
			expect(await done.json()).toEqual({ name: "Acme", added: true });
			const again = await post(ann, "slack/finish", { code: "c", state });
			expect(again.status).toBe(400);
			const link = await linkOf(db, "slack", slack.slackUser(team, "U1"));
			expect(link?.userId).toBe(ann);
		});

		test("the workspace's token is stored sealed", async () => {
			const [row] = await db
				.select()
				.from(slack.slackInstall)
				.where(eq(slack.slackInstall.teamId, team));
			expect(row.token).not.toContain("xoxb");
			expect(await slack.installToken(db, team)).toBe("xoxb-secret");
		});

		test("a thread stays with whoever started it", async () => {
			const id = `${team}:C1:1`;
			const first = { userId: ann, agentId: null };
			await slack.claimThread(db, id, first);
			const second = await slack.claimThread(db, id, { ...first, userId: bob });
			expect(second?.userId).toBe(ann);
		});
	},
);

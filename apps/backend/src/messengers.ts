import { zValidator } from "@hono/zod-validator";
import {
	linksOfUser,
	maskEmail,
	newLinkCode,
	saveLink,
	takeLinkCode,
	unlink,
} from "@repo/shared/messengers";
import { installToken, saveInstall, slackUser } from "@repo/shared/slack";
import { validTimezone } from "@repo/shared/time";
import { Hono } from "hono";
import { z } from "zod";
import { type Env, requireUser } from "./auth";
import { db } from "./db";
import { quota } from "./redis";
import { slackLink, slackPerson, slackReady } from "./slack-oauth";

// The bot people talk to; without it the feature is off. Its token lives only in the agent.
const bot = () => process.env.TELEGRAM_BOT_USERNAME?.replace(/^@/, "");

const timezone = z.string().max(64).refine(validTimezone);
const tooMany = (userId: string) =>
	quota(`link-code:${userId}`, 10, 60 * 60_000);
const WAIT = { error: "Too many tries. Wait an hour." };

export const messengers = new Hono<Env>()
	.use(requireUser)
	.get("/", async (c) => {
		const links = await linksOfUser(db, c.get("user").id);
		const name = (p: string) =>
			links.find((l) => l.provider === p)?.name ?? null;
		return c.json(
			{
				telegram: { available: !!bot(), name: name("telegram") },
				slack: { available: slackReady(), name: name("slack") },
			},
			200,
		);
	})
	// A link that opens the bot; pressing Start there joins that Telegram account to this user.
	.post("/telegram", zValidator("json", z.object({ timezone })), async (c) => {
		const { id: userId, email } = c.get("user");
		const name = bot();
		if (!name) return c.json({ error: "Telegram isn't set up." }, 404);
		if (await tooMany(userId)) return c.json(WAIT, 429);
		const code = await newLinkCode(db, {
			userId,
			email: maskEmail(email),
			timezone: c.req.valid("json").timezone,
		});
		return c.json({ url: `https://t.me/${name}?start=${code}` }, 200);
	})
	// Slack's own page: add the bot to a workspace, or only say who this user is there.
	.post(
		"/slack",
		zValidator("json", z.object({ timezone, add: z.boolean() })),
		async (c) => {
			const { id: userId, email } = c.get("user");
			const { add, timezone } = c.req.valid("json");
			if (!slackReady()) return c.json({ error: "Slack isn't set up." }, 404);
			if (await tooMany(userId)) return c.json(WAIT, 429);
			const code = await newLinkCode(db, {
				userId,
				email: maskEmail(email),
				timezone,
			});
			return c.json(
				{ url: slackLink(add, `${add ? "add" : "me"}.${code}`) },
				200,
			);
		},
	)
	// Back from Slack. The state must be one this same user started, so nobody can be tricked into
	// joining their Slack to someone else's account.
	.post(
		"/slack/finish",
		zValidator(
			"json",
			z.object({
				code: z.string().min(1).max(500),
				state: z.string().regex(/^(add|me)\.[\w-]{20,64}$/),
			}),
		),
		async (c) => {
			const { code, state } = c.req.valid("json");
			const [kind, secret] = state.split(".");
			const owner = await takeLinkCode(db, secret);
			const userId = c.get("user").id;
			if (owner?.userId !== userId)
				return c.json({ error: "That took too long. Connect again." }, 400);
			const who = await slackPerson(kind === "add", code).catch((e) => {
				console.error("slack sign-in failed", e);
				return null;
			});
			if (!who)
				return c.json({ error: "Slack didn't confirm it. Try again." }, 502);
			const { teamId, team: name, token } = who;
			if (token)
				await saveInstall(db, { teamId, name, token, installedBy: userId });
			await saveLink(db, {
				provider: "slack",
				externalId: slackUser(teamId, who.userId),
				userId,
				name,
				timezone: owner.timezone,
			});
			return c.json({ name, added: !!(await installToken(db, teamId)) }, 200);
		},
	)
	.delete(
		"/:provider",
		zValidator("param", z.object({ provider: z.enum(["telegram", "slack"]) })),
		async (c) => {
			await unlink(db, c.req.valid("param").provider, c.get("user").id);
			return c.json({ ok: true }, 200);
		},
	);

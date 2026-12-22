import { zValidator } from "@hono/zod-validator";
import { agentGroup } from "@repo/shared/groups";
import { chat } from "@repo/shared/schema";
import { and, desc, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { type Env, requireUser } from "./auth";
import { ownsAvatar } from "./avatars";
import { chatDelete } from "./chat-delete";
import { attentionSql, statusSql } from "./chat-events";
import { avatar, instructions, MAX_CHATS } from "./chat-fields";
import { chatPatch } from "./chat-patch";
import { chatRead } from "./chat-read";
import { db } from "./db";
// Chained so Hono RPC infers route types; the sub-routers share the requireUser above.
export const chats = new Hono<Env>()
	.use(requireUser)
	// Admin chat made on first visit; unique index blocks parallel inserts.
	.get("/", async (c) => {
		const userId = c.get("user").id;
		const list = () =>
			db
				.select({
					id: chat.id,
					title: chat.title,
					admin: chat.admin,
					avatar: chat.avatar,
					// Trimmed in SQL: the list carries a preview, not the whole text.
					blurb: sql<string | null>`left(${chat.instructions}, 80)`,
					updatedAt: chat.updatedAt,
					// Approvals and questions still waiting for the user in this chat's session.
					// Plus its routines' runs waiting for an approval: one badge per agent. Table-qualified: drizzle writes a bare "id" here.
					attention: sql<number>`${attentionSql(chat.eveSessionId)} + (select count(*)::int from user_routine_approval a join user_routine r on r.id = a.routine_id where r.agent_id = "chat"."id" and r.user_id = "chat"."user_id" and a.status = 'pending' and a.created_at > now() - interval '7 days')`,
					status: statusSql(chat.eveSessionId),
				})
				.from(chat)
				.where(
					and(
						eq(chat.userId, userId),
						// Routine runs have their own history (routines.ts), not Recent.
						sql`not exists (select 1 from user_routine_run r where r.chat_id = ${chat.id})`,
						// Groups list under Groups (groups.ts), not Agents.
						sql`not exists (select 1 from ${agentGroup} g where g.id = ${chat.id})`,
					),
				)
				.orderBy(desc(chat.updatedAt));
		let rows = await list();
		if (!rows.some((r) => r.admin)) {
			await db
				.insert(chat)
				.values({
					id: crypto.randomUUID(),
					userId,
					title: "Admin",
					admin: true,
				})
				.onConflictDoNothing();
			rows = await list();
		}
		return c.json({ chats: rows }, 200);
	})
	.post(
		"/",
		zValidator(
			"json",
			z.object({
				title: z.string().trim().min(1).max(200),
				instructions,
				avatar,
			}),
		),
		async (c) => {
			const userId = c.get("user").id;
			if (!(await ownsAvatar(userId, c.req.valid("json").avatar ?? null)))
				return c.json({ error: "Unknown avatar" }, 400);
			// A cap on agents and chats (routine-run chats don't count): no unbounded rows per user.
			// shortcut: check then insert, a burst can pass by a few; the write limit bounds the burst.
			const [{ n }] = await db
				.select({ n: sql<number>`count(*)::int` })
				.from(chat)
				.where(
					and(
						eq(chat.userId, userId),
						sql`not exists (select 1 from user_routine_run r where r.chat_id = ${chat.id})`,
					),
				);
			if (n >= MAX_CHATS)
				return c.json(
					{
						error: `You can have at most ${MAX_CHATS} chats. Delete some to make new ones.`,
					},
					409,
				);
			const [row] = await db
				.insert(chat)
				.values({
					id: crypto.randomUUID(),
					userId,
					...c.req.valid("json"),
				})
				.returning({ id: chat.id });
			return c.json({ id: row.id }, 201);
		},
	)
	.route("/", chatRead)
	.route("/", chatPatch)
	.route("/", chatDelete);

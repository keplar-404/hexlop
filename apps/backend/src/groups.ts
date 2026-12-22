// Group chats of agents. Plug-in module: mounted with one line in index.ts.
// A group is a normal chat (same id) plus members; /clear works on it like any chat.
import { zValidator } from "@hono/zod-validator";
import { agentGroup, groupMember, MAX_GROUPS } from "@repo/shared/groups";
import { newGroup } from "@repo/shared/groups-input";
import { ownChat } from "@repo/shared/own-chat";
import { chat } from "@repo/shared/schema";
import { and, count, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { type Env, requireUser } from "./auth";
import { attentionSql, statusSql } from "./chat-events";
import { db } from "./db";
import { groupEdit } from "./group-edit";
import { ownAgents, sameName } from "./groups-lib";

export const groups = new Hono<Env>()
	.use(requireUser)
	// With member ids, so the edit dialog needs no extra request.
	.get("/", async (c) => {
		const userId = c.get("user").id;
		const [rows, members, [adminChat]] = await Promise.all([
			db
				.select({
					id: agentGroup.id,
					name: chat.title,
					updatedAt: chat.updatedAt,
					attention: attentionSql(chat.eveSessionId),
					status: statusSql(chat.eveSessionId),
				})
				.from(agentGroup)
				.innerJoin(chat, eq(chat.id, agentGroup.id))
				.where(eq(agentGroup.userId, userId))
				.orderBy(desc(agentGroup.createdAt)),
			db
				.select({
					groupId: groupMember.groupId,
					chatId: groupMember.chatId,
					title: chat.title,
				})
				.from(groupMember)
				// Own chats only: a member title never leaks across users.
				.innerJoin(chat, ownChat(groupMember.chatId, userId))
				.where(eq(groupMember.userId, userId)),
			// The Admin leads every group: its face goes first.
			db
				.select({ id: chat.id })
				.from(chat)
				.where(and(eq(chat.userId, userId), eq(chat.admin, true))),
		]);
		return c.json(
			{
				groups: rows.map((g) => {
					const inGroup = members.filter((m) => m.groupId === g.id);
					return {
						...g,
						admin: adminChat?.id ?? null,
						members: inGroup.map((m) => m.chatId),
						// Same order as members: the chat matches @names to faces (soleMention).
						names: inGroup.map((m) => m.title),
						// No reply yet: the line under the name lists who is in it.
						status:
							g.status ?? (inGroup.map((m) => m.title).join(", ") || null),
					};
				}),
			},
			200,
		);
	})
	.post("/", zValidator("json", newGroup), async (c) => {
		const userId = c.get("user").id;
		const { name, members } = c.req.valid("json");
		const [[{ n }], agents] = await Promise.all([
			db
				.select({ n: count() })
				.from(agentGroup)
				.where(eq(agentGroup.userId, userId)),
			ownAgents(userId, members),
		]);
		if (n >= MAX_GROUPS)
			return c.json({ error: `You can have up to ${MAX_GROUPS} groups.` }, 409);
		if (!agents.length)
			return c.json({ error: "Pick at least one of your agents." }, 400);
		const dup = sameName(agents);
		if (dup)
			return c.json(
				{ error: `Two agents are named "${dup}". Rename one first.` },
				400,
			);
		const id = crypto.randomUUID();
		await db.transaction(async (tx) => {
			await tx.insert(chat).values({ id, userId, title: name });
			await tx.insert(agentGroup).values({ id, userId });
			await tx
				.insert(groupMember)
				.values(agents.map((a) => ({ groupId: id, chatId: a.id, userId })));
		});
		return c.json({ id }, 201);
	})
	.route("/", groupEdit);

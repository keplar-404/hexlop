import { zValidator } from "@hono/zod-validator";
import { wipeChat } from "@repo/shared/chat-wipe";
import { agentGroup, groupMember } from "@repo/shared/groups";
import { newGroup } from "@repo/shared/groups-input";
import { ownChat } from "@repo/shared/own-chat";
import { chat } from "@repo/shared/schema";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import type { Env } from "./auth";
import { endSession } from "./chat-delete";
import { db } from "./db";
import { mine, ownAgents, sameName } from "./groups-lib";
import { uuidParam as groupId } from "./params";
import { dropTrigger } from "./routine-trigger-sync";

export const groupEdit = new Hono<Env>()
	// Rename and set the members (add or remove). The Admin picks it up within a minute.
	.put("/:id", groupId, zValidator("json", newGroup), async (c) => {
		const userId = c.get("user").id;
		const id = c.req.valid("param").id;
		const { name, members } = c.req.valid("json");
		const [[group], agents] = await Promise.all([
			db.select({ id: agentGroup.id }).from(agentGroup).where(mine(userId, id)),
			ownAgents(userId, members),
		]);
		if (!group) return c.json({ error: "Not found" }, 404);
		if (!agents.length)
			return c.json({ error: "Pick at least one of your agents." }, 400);
		const dup = sameName(agents);
		if (dup)
			return c.json(
				{ error: `Two agents are named "${dup}". Rename one first.` },
				400,
			);
		await db.transaction(async (tx) => {
			await tx.update(chat).set({ title: name }).where(ownChat(id, userId));
			await tx.delete(groupMember).where(eq(groupMember.groupId, id));
			await tx
				.insert(groupMember)
				.values(agents.map((a) => ({ groupId: id, chatId: a.id, userId })));
		});
		return c.json({ ok: true }, 200);
	})
	// Same as deleting the chat (session, helpers, events, files), plus the group rows.
	.delete("/:id", groupId, async (c) => {
		const userId = c.get("user").id;
		const id = c.req.valid("param").id;
		const [group] = await db
			.select({ id: agentGroup.id })
			.from(agentGroup)
			.where(mine(userId, id));
		if (!group) return c.json({ error: "Not found" }, 404);
		const done = await wipeChat(db, userId, id, {
			keep: false,
			atomic: (writes) =>
				db.transaction(async (tx) => {
					for (const q of writes(tx)) await q;
					await tx.delete(groupMember).where(eq(groupMember.groupId, id));
					await tx.delete(agentGroup).where(mine(userId, id));
				}),
			end: endSession(c, "Group deleted by user"),
			dropTrigger,
		});
		if (done === "not-found") {
			// The chat is gone already (deleted from Recent): drop the leftover rows.
			await db.transaction(async (tx) => {
				await tx.delete(groupMember).where(eq(groupMember.groupId, id));
				await tx.delete(agentGroup).where(mine(userId, id));
			});
		}
		return c.json({ ok: true }, 200);
	});

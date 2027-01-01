import { wipeChat } from "@repo/shared/chat-wipe";
import type { Db } from "@repo/shared/db";
import { agentGroup, groupMember } from "@repo/shared/groups";
import { type Writes, wipeRuns } from "@repo/shared/routine-wipe";
import { routine, routineRun } from "@repo/shared/routines";
import { and, eq, inArray, or } from "drizzle-orm";
import { type Context, Hono } from "hono";
import type { Env } from "./auth";
import { eveUrl } from "./chat-fields";
import { db } from "./db";
import { uuidParam as chatId } from "./params";
import { dropTrigger } from "./routine-trigger-sync";

export const chatDelete = new Hono<Env>()
	.delete("/:id", chatId, async (c) => {
		const done = await wipe(c, false);
		if (done === "admin")
			return c.json({ error: "The Admin chat can't be deleted." }, 403);
		if (done === "not-found") return c.json({ error: "Not found" }, 404);
		return c.json({ ok: true }, 200);
	})
	// Also wipes the runs of this agent's routines (the routines stay).
	.post("/:id/clear", chatId, async (c) => {
		if ((await wipe(c, true)) === "not-found")
			return c.json({ error: "Not found" }, 404);
		const userId = c.get("user").id;
		const chatIds = await wipeRuns(
			db,
			userId,
			inArray(
				routineRun.routineId,
				db
					.select({ id: routine.id })
					.from(routine)
					.where(
						and(
							eq(routine.userId, userId),
							eq(routine.agentId, c.req.param("id") ?? ""),
						),
					),
			),
			{ end: endSession(c, "Cleared by user"), atomic: inTx },
		);
		return c.json({ ok: true, chatIds }, 200);
	});

export const inTx = (writes: (d: Db) => Writes) =>
	db.transaction(async (tx) => {
		for (const q of writes(tx)) await q;
	});

export const endSession =
	(c: Context<Env>, reason: string) => async (sid: string) => {
		const res = await fetch(
			`${eveUrl}/eve/v1/session/${encodeURIComponent(sid)}/end`,
			{
				method: "POST",
				headers: {
					"content-type": "application/json",
					authorization: c.req.header("authorization") ?? "",
				},
				body: JSON.stringify({ reason }),
				signal: AbortSignal.timeout(10_000),
			},
		);
		// 404/410: session already gone or expired; 409: already ending.
		if (!res.ok && ![404, 409, 410].includes(res.status))
			throw new Error(String(res.status));
	};

const wipe = (c: Context<Env>, keep: boolean) =>
	wipeChat(db, c.get("user").id, c.req.param("id") ?? "", {
		keep,
		atomic: (writes) =>
			db.transaction(async (tx) => {
				for (const q of writes(tx)) await q;
				if (keep) return;
				// The chat may be a group or a group member: drop their group rows too.
				const id = c.req.param("id") ?? "";
				const userId = c.get("user").id;
				await tx
					.delete(groupMember)
					.where(
						and(
							eq(groupMember.userId, userId),
							or(eq(groupMember.groupId, id), eq(groupMember.chatId, id)),
						),
					);
				await tx
					.delete(agentGroup)
					.where(and(eq(agentGroup.id, id), eq(agentGroup.userId, userId)));
			}),
		end: endSession(c, keep ? "Cleared by user" : "Deleted by user"),
		dropTrigger,
	});

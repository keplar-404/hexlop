import { zValidator } from "@hono/zod-validator";
import { MAX_USER_AVATARS, parseRef } from "@repo/shared/avatar";
import { DAY_MS } from "@repo/shared/rate-limit";
import { chat } from "@repo/shared/schema";
import { userAvatar } from "@repo/shared/schema-user";
import { and, eq, inArray, like } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { type Env, requireUser } from "./auth";
import { avatarGenerate } from "./avatar-generate";
import { save } from "./avatars-lib";
import { db } from "./db";
import { quota } from "./redis";

const ID = z.string().regex(/^[0-9a-f]{12}$/);

// A chat may point only at gallery shapes or at this user's own custom shapes.
export async function ownsAvatar(userId: string, ref: string | null) {
	const r = parseRef(ref);
	if (!ref) return true;
	if (!r) return false;
	if (r.kind === "g") return true;
	const [row] = await db
		.select({ id: userAvatar.id })
		.from(userAvatar)
		.where(and(eq(userAvatar.userId, userId), eq(userAvatar.id, r.id)));
	return !!row;
}

export const avatars = new Hono<Env>()
	.use(requireUser)
	.get("/", async (c) => {
		const rows = await db
			.select({ id: userAvatar.id, definition: userAvatar.definition })
			.from(userAvatar)
			.where(eq(userAvatar.userId, c.get("user").id));
		return c.json({ avatars: rows }, 200);
	})
	// Content ids never change, so the browser may keep these forever.
	.get(
		"/by-id",
		zValidator(
			"query",
			z.object({
				ids: z
					.string()
					.transform((s) => [...new Set(s.split(","))])
					.pipe(z.array(ID).min(1).max(MAX_USER_AVATARS)),
			}),
		),
		async (c) => {
			const rows = await db
				.select({ id: userAvatar.id, definition: userAvatar.definition })
				.from(userAvatar)
				.where(
					and(
						eq(userAvatar.userId, c.get("user").id),
						inArray(userAvatar.id, c.req.valid("query").ids),
					),
				);
			c.header("cache-control", "private, max-age=31536000, immutable");
			return c.json({ avatars: rows }, 200);
		},
	)
	.post(
		"/",
		zValidator("json", z.object({ definition: z.unknown() })),
		async (c) => {
			const userId = c.get("user").id;
			if (await quota(`avatar-save:${userId}`, 60, DAY_MS))
				return c.json({ error: "Too many avatars today." }, 429);
			const r = await save(userId, c.req.valid("json").definition);
			if ("errors" in r)
				return c.json({ error: (r.errors ?? []).join(" ") }, 400);
			return c.json(r, 201);
		},
	)
	.route("/", avatarGenerate)
	.delete("/:id", zValidator("param", z.object({ id: ID })), async (c) => {
		const userId = c.get("user").id;
		const id = c.req.valid("param").id;
		await db.transaction(async (tx) => {
			await tx
				.delete(userAvatar)
				.where(and(eq(userAvatar.userId, userId), eq(userAvatar.id, id)));
			// Chats that used it go back to their default face (null).
			await tx
				.update(chat)
				.set({ avatar: null })
				.where(and(eq(chat.userId, userId), like(chat.avatar, `u:${id}.%`)));
		});
		return c.json({ ok: true }, 200);
	});

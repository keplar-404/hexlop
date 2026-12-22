import { zValidator } from "@hono/zod-validator";
import {
	MAX_MEMORY_CHARS,
	readMemory,
	replaceMemory,
} from "@repo/shared/memory";
import { Hono } from "hono";
import { z } from "zod";
import { type Env, requireUser } from "./auth";
import { db } from "./db";
import { meApps } from "./me-apps";

export const me = new Hono<Env>()
	.use(requireUser)
	.get("/memory", async (c) => {
		const content = await readMemory(db, c.get("user").id);
		return c.json({ content, max: MAX_MEMORY_CHARS }, 200);
	})
	.put(
		"/memory",
		zValidator("json", z.object({ content: z.string().max(MAX_MEMORY_CHARS) })),
		async (c) => {
			const { content } = c.req.valid("json");
			return c.json(
				{ content: await replaceMemory(db, c.get("user").id, content) },
				200,
			);
		},
	)
	.route("/", meApps);

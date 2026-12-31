import { zValidator } from "@hono/zod-validator";
import {
	MAX_MEMORY_CHARS,
	readShared,
	replaceBusiness,
	replaceMemory,
} from "@repo/shared/memory";
import { Hono } from "hono";
import { z } from "zod";
import { type Env, requireUser } from "./auth";
import { db } from "./db";
import { meApps } from "./me-apps";

const page = z.object({ content: z.string().max(MAX_MEMORY_CHARS) });

export const me = new Hono<Env>()
	.use(requireUser)
	.get("/memory", async (c) => {
		const { content } = await readShared(db, c.get("user").id);
		return c.json({ content, max: MAX_MEMORY_CHARS }, 200);
	})
	.put("/memory", zValidator("json", page), async (c) => {
		const { content } = c.req.valid("json");
		return c.json(
			{ content: await replaceMemory(db, c.get("user").id, content) },
			200,
		);
	})
	.get("/business", async (c) => {
		const { business } = await readShared(db, c.get("user").id);
		return c.json({ content: business, max: MAX_MEMORY_CHARS }, 200);
	})
	.put("/business", zValidator("json", page), async (c) => {
		const { content } = c.req.valid("json");
		return c.json(
			{ content: await replaceBusiness(db, c.get("user").id, content) },
			200,
		);
	})
	.route("/", meApps);

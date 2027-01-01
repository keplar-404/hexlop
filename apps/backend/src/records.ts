import { zValidator } from "@hono/zod-validator";
import {
	deleteRecords,
	findRecords,
	recordKinds,
} from "@repo/shared/record-queries";
import { Hono } from "hono";
import { z } from "zod";
import { type Env, requireUser } from "./auth";
import { db } from "./db";
import { uuidParam as id } from "./params";

// The business records the user's agents keep: read and deleted here, written by the agents.
export const records = new Hono<Env>()
	.use(requireUser)
	.get(
		"/",
		zValidator(
			"query",
			z.object({
				kind: z.string().max(40).optional(),
				query: z.string().max(200).optional(),
				from: z.coerce.number().int().min(0).optional(),
			}),
		),
		async (c) => {
			const userId = c.get("user").id;
			const [found, kinds] = await Promise.all([
				findRecords(db, userId, c.req.valid("query")),
				recordKinds(db, userId),
			]);
			return c.json({ ...found, kinds }, 200);
		},
	)
	.delete("/:id", id, async (c) => {
		const gone = await deleteRecords(db, c.get("user").id, [
			c.req.valid("param"),
		]);
		return gone.length
			? c.json({ ok: true }, 200)
			: c.json({ error: "Not found" }, 404);
	});

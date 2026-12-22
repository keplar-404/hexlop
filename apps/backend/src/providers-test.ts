// Settings' Test button: opens the user's saved key for this one call and asks the provider
// whether it takes it. The key never leaves the server; the answer is only valid/invalid/unknown.
import { zValidator } from "@hono/zod-validator";
import { checkKey } from "@repo/shared/live-models";
import { decryptKey } from "@repo/shared/provider-keys";
import { PROVIDER_ID } from "@repo/shared/provider-refs";
import { findProvider } from "@repo/shared/providers";
import { overLimit } from "@repo/shared/rate-limit";
import { userProviderKey } from "@repo/shared/schema-user";
import { and, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import type { Env } from "./auth";
import { db } from "./db";

export const providersTest = new Hono<Env>().post(
	"/:id/test",
	zValidator("param", z.object({ id: z.string().regex(PROVIDER_ID) })),
	async (c) => {
		const userId = c.get("user").id;
		const { id } = c.req.valid("param");
		if (await overLimit(db, `provider-test:${userId}`, 30, 60 * 60_000))
			return c.json({ error: "Too many tests. Try again later." }, 429);
		const [row] = await db
			.select({
				sealed: userProviderKey.sealed,
				config: userProviderKey.config,
			})
			.from(userProviderKey)
			.where(
				and(
					eq(userProviderKey.userId, userId),
					eq(userProviderKey.provider, id),
				),
			);
		const p = findProvider(id);
		if (!row || !p) return c.json({ error: "Not found" }, 404);
		const secret = JSON.parse(decryptKey(userId, id, row.sealed));
		const status = await checkKey(p, secret, row.config);
		return c.json({ status }, 200);
	},
);

import { zValidator } from "@hono/zod-validator";
import { ComposioError, ensureToolkit } from "@repo/shared/composio-toolkits";
import { MAX_MCP_PER_USER, MCP_NAME, mcpUrlError } from "@repo/shared/mcp";
import { overLimit } from "@repo/shared/rate-limit";
import { userMcp } from "@repo/shared/schema-user";
import { and, count, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import type { Env } from "./auth";
import { db } from "./db";
import { connectLink, mine, returnTo, view } from "./mcp-lib";

export const mcpCreate = new Hono<Env>().post(
	"/",
	zValidator(
		"json",
		z.object({
			name: z.string().regex(MCP_NAME),
			url: z.string().max(500),
			auth: z.enum(["none", "key", "oauth"]),
			header: z
				.string()
				.regex(/^[A-Za-z0-9-]{1,64}$/)
				.optional(),
			returnTo,
		}),
	),
	async (c) => {
		const userId = c.get("user").id;
		const { name, url, auth, header } = c.req.valid("json");
		if (await overLimit(db, `mcp-add:${userId}`, 10, 60 * 60_000))
			return c.json({ error: "Too many tries. Try again later." }, 429);
		// Header names are letters and dashes; keys have digits or are long.
		if (header && !/^[A-Za-z][A-Za-z-]{0,39}$/.test(header))
			return c.json(
				{
					error:
						"That looks like a key. Enter the header name (like Authorization); you'll type the key on Composio's page next.",
				},
				400,
			);
		const bad = mcpUrlError(url);
		if (bad) return c.json({ error: bad }, 400);
		const [[dup], [{ n }]] = await Promise.all([
			db.select({ name: userMcp.name }).from(userMcp).where(mine(userId, name)),
			db.select({ n: count() }).from(userMcp).where(eq(userMcp.userId, userId)),
		]);
		if (dup)
			return c.json({ error: `“${name}” is taken. Remove it first.` }, 409);
		if (n >= MAX_MCP_PER_USER)
			return c.json(
				{ error: `You can add at most ${MAX_MCP_PER_USER} servers.` },
				409,
			);
		if (
			(
				await db
					.select({ name: userMcp.name })
					.from(userMcp)
					.where(and(eq(userMcp.userId, userId), eq(userMcp.url, url)))
			).length
		)
			return c.json({ error: "You already added this server." }, 409);
		let toolkit: Awaited<ReturnType<typeof ensureToolkit>>;
		try {
			toolkit = await ensureToolkit({ name, url, auth, header });
		} catch (e) {
			if (e instanceof ComposioError) return c.json({ error: e.message }, 400);
			throw e;
		}
		const [row] = await db
			.insert(userMcp)
			.values({ userId, name, url, ...toolkit })
			.onConflictDoNothing()
			.returning();
		if (!row)
			return c.json({ error: `“${name}” is taken. Remove it first.` }, 409);
		const connectUrl =
			toolkit.auth === "none"
				? null
				: await connectLink(userId, toolkit.slug, c.req.valid("json").returnTo);
		return c.json(
			{
				server: view(row, new Set()),
				connectUrl,
				reused: toolkit.auth !== auth,
			},
			200,
		);
	},
);

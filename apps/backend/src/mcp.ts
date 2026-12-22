// Composio hosts custom MCP toolkits; we keep no keys or tokens.
import { zValidator } from "@hono/zod-validator";
import { deleteToolkit } from "@repo/shared/composio-toolkits";
import { MCP_NAME, slugInUse } from "@repo/shared/mcp";
import { overLimit } from "@repo/shared/rate-limit";
import { userMcp } from "@repo/shared/schema-user";
import { desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { type Env, requireUser } from "./auth";
import { composio, connectedSlugs, forget } from "./composio";
import { db } from "./db";
import { mcpCreate } from "./mcp-create";
import { connectLink, mine, returnTo, view } from "./mcp-lib";

const nameParam = zValidator(
	"param",
	z.object({ name: z.string().regex(MCP_NAME) }),
);

export const mcp = new Hono<Env>()
	.use(requireUser)
	.get("/", async (c) => {
		const userId = c.get("user").id;
		const rows = await db
			.select()
			.from(userMcp)
			.where(eq(userMcp.userId, userId))
			.orderBy(desc(userMcp.createdAt));
		const on = rows.some((r) => r.auth !== "none")
			? await connectedSlugs(userId).catch(() => new Set<string>())
			: new Set<string>();
		return c.json({ servers: rows.map((r) => view(r, on)) }, 200);
	})
	.route("/", mcpCreate)
	.post(
		"/:name/connect",
		nameParam,
		zValidator("json", z.object({ returnTo })),
		async (c) => {
			const userId = c.get("user").id;
			if (await overLimit(db, `apps-change:${userId}`, 10, 60_000))
				return c.json({ error: "Too many requests" }, 429);
			const [row] = await db
				.select()
				.from(userMcp)
				.where(mine(userId, c.req.valid("param").name));
			if (!row || row.auth === "none")
				return c.json({ error: "Not found" }, 404);
			const url = await connectLink(
				userId,
				row.slug,
				c.req.valid("json").returnTo,
			);
			return c.json({ url }, 200);
		},
	)
	.delete("/:name", nameParam, async (c) => {
		const userId = c.get("user").id;
		const [row] = await db
			.delete(userMcp)
			.where(mine(userId, c.req.valid("param").name))
			.returning();
		if (!row) return c.json({ error: "Not found" }, 404);
		if (await slugInUse(db, row.slug)) {
			// Others still use the toolkit: remove only this user's connections.
			const { items } = await composio().connectedAccounts.list({
				userIds: [userId],
				toolkitSlugs: [row.slug.toLowerCase()],
			});
			for (const a of items) await composio().connectedAccounts.delete(a.id);
		} else {
			// The last user: delete the toolkit (Composio revokes its connections).
			await deleteToolkit(row.slug).catch(() => {});
		}
		await forget(userId);
		return c.json({ ok: true }, 200);
	});

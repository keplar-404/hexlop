import { zValidator } from "@hono/zod-validator";
import { overLimit } from "@repo/shared/rate-limit";
import { Hono } from "hono";
import { z } from "zod";
import { type Env, webUrl } from "./auth";
import {
	appSession,
	composio,
	connectedSlugs,
	forget,
	tooMany,
} from "./composio";
import {
	APP_PAGE,
	type CatalogApp,
	catalogFor,
	othersCustom,
	slug,
	toolkitDetails,
} from "./composio-catalog";
import { db } from "./db";
import { limited } from "./redis";

export const meApps = new Hono<Env>()
	.get(
		"/apps/all",
		zValidator(
			"query",
			z.object({
				q: z.string().max(100).optional(),
				cursor: z.coerce.number().int().min(0).max(5000).optional(),
				refresh: z.literal("1").optional(),
				status: z.enum(["all", "connected"]).optional(),
			}),
		),
		async (c) => {
			const userId = c.get("user").id;
			const { q, cursor = 0, refresh, status = "all" } = c.req.valid("query");
			if (await limited(`apps-list:${userId}`, 60, 60_000))
				return c.json(tooMany, 429);
			const fresh =
				!!refresh && !(await limited(`apps-refresh:${userId}`, 5, 60_000));
			const [catalog, on] = await Promise.all([
				catalogFor(userId),
				connectedSlugs(userId, fresh),
			]);
			const needle = q?.trim().toLowerCase();
			const found = catalog.filter(
				(a) =>
					(!needle ||
						a.name.toLowerCase().includes(needle) ||
						a.slug.includes(needle)) &&
					(status === "all" || on.has(a.slug)),
			);
			const page = found.slice(cursor, cursor + APP_PAGE);
			const mark = (a: CatalogApp) => ({ ...a, connected: on.has(a.slug) });
			return c.json(
				{
					connected: catalog.filter((a) => on.has(a.slug)).map(mark),
					apps: page.map(mark),
					cursor: cursor + APP_PAGE < found.length ? cursor + APP_PAGE : null,
				},
				200,
			);
		},
	)
	.get("/apps/:slug", slug, async (c) => {
		const userId = c.get("user").id;
		const want = c.req.valid("param").slug;
		if (await othersCustom(userId, want))
			return c.json({ error: "Not found" }, 404);
		if (await limited(`apps-one:${userId}`, 30, 60_000))
			return c.json(tooMany, 429);
		const [catalog, on] = await Promise.all([
			catalogFor(userId),
			connectedSlugs(userId),
		]);
		const hit = catalog.find((a) => a.slug === want);
		if (hit)
			return c.json(
				{ name: hit.name, logo: hit.logo ?? null, connected: on.has(want) },
				200,
			);
		// A session enabled for just that toolkit lists only it (configuring-sessions).
		const session = await composio().create(userId, {
			toolkits: [want],
			sandbox: { enable: false },
		});
		const [app] = (await session.toolkits()).items;
		if (!app) return c.json({ error: "Not found" }, 404);
		return c.json(
			{
				name: app.name,
				logo: app.logo ?? null,
				connected: !!app.connection?.connectedAccount?.id,
			},
			200,
		);
	})
	// Details + tools are the same for every user: cached a day in app_cache, connected state stays per user.
	.get("/apps/:slug/details", slug, async (c) => {
		const userId = c.get("user").id;
		const want = c.req.valid("param").slug;
		if (!/^[a-z0-9_-]+$/i.test(want) || (await othersCustom(userId, want)))
			return c.json({ error: "Not found" }, 404);
		if (await limited(`apps-details:${userId}`, 30, 60_000))
			return c.json(tooMany, 429);
		const [details, on] = await Promise.all([
			toolkitDetails(want.toLowerCase()).catch(() => null),
			connectedSlugs(userId),
		]);
		if (!details) return c.json({ error: "Not found" }, 404);
		return c.json({ ...details, connected: on.has(want.toLowerCase()) }, 200);
	})
	// returnTo limited to dashboard pages: no open redirect.
	.post(
		"/apps/:slug/connect",
		slug,
		zValidator(
			"json",
			z.object({ returnTo: z.string().regex(/^\/dashboard(\/[\w-]*)*$/) }),
		),
		async (c) => {
			if (await overLimit(db, `apps-change:${c.get("user").id}`, 10, 60_000))
				return c.json(tooMany, 429);
			if (await othersCustom(c.get("user").id, c.req.valid("param").slug))
				return c.json({ error: "Not found" }, 404);
			const session = await appSession(c.get("user").id);
			// Re-read connections when the user comes back from Composio.
			await forget(c.get("user").id);
			const request = await session.authorize(c.req.valid("param").slug, {
				callbackUrl: `${webUrl}${c.req.valid("json").returnTo}`,
			});
			return c.json({ url: request.redirectUrl }, 200);
		},
	)
	// Only an account found in this user's own connected toolkits can be deleted.
	.delete("/apps/:slug", slug, async (c) => {
		if (await overLimit(db, `apps-change:${c.get("user").id}`, 10, 60_000))
			return c.json(tooMany, 429);
		const session = await appSession(c.get("user").id);
		const { items } = await session.toolkits({ isConnected: true });
		const id = items.find((t) => t.slug === c.req.valid("param").slug)
			?.connection?.connectedAccount?.id;
		if (!id) return c.json({ error: "Not found" }, 404);
		await composio().connectedAccounts.delete(id);
		await forget(c.get("user").id);
		return c.json({ ok: true }, 200);
	});

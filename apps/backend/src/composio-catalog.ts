import { zValidator } from "@hono/zod-validator";
import { listMcp } from "@repo/shared/mcp";
import { z } from "zod";
import { cached, composio, DAY, store } from "./composio";
import { db } from "./db";

export type CatalogApp = { slug: string; name: string; logo?: string };

export const APP_PAGE = 20;

export async function catalogFor() {
	if (memCatalog && Date.now() - memCatalog.at < CATALOG_MEM_MS)
		return memCatalog.data;
	const catalog = await cached<CatalogApp[]>("catalog");
	if (!catalog) return (await refreshCatalog()).data;
	memCatalog = { ...catalog, at: Date.now() };
	// Stale: serve it now, refresh in the background.
	if (Date.now() - catalog.updatedAt.getTime() > DAY)
		void refreshCatalog().catch(() => {});
	return catalog.data;
}

export async function othersCustom(userId: string, slug: string) {
	if (!CUSTOM.test(slug)) return false;
	const mine = await listMcp(db, userId);
	return !mine.some((m) => m.slug.toLowerCase() === slug.toLowerCase());
}

export async function toolkitDetails(slug: string): Promise<AppDetails> {
	const key = `details:${slug}`;
	const hit = await cached<AppDetails>(key);
	if (hit && Date.now() - hit.updatedAt.getTime() <= DAY) return hit.data;
	let p = loading.get(slug);
	if (!p) {
		p = (async () => {
			const [kit, tools] = await Promise.all([
				composio().toolkits.get(slug),
				composio().tools.getRawComposioTools({ toolkits: [slug], limit: 1000 }),
			]);
			const data: AppDetails = {
				slug,
				name: kit.name,
				logo: kit.meta.logo ?? null,
				description: kit.meta.description ?? "",
				tools: tools.map((t) => ({
					slug: t.slug,
					name: t.name,
					description: (t.description ?? "").split("\n")[0].slice(0, 300),
				})),
			};
			await store(key, data);
			return data;
		})().finally(() => loading.delete(slug));
		loading.set(slug, p);
	}
	// Composio down: serve the stale copy rather than nothing.
	return p.catch((e) => {
		if (hit) return hit.data;
		throw e;
	});
}

export const slug = zValidator(
	"param",
	z.object({ slug: z.string().min(1).max(100) }),
);

// shortcut: per instance; a refresh on another instance shows here within 10 minutes.
// ~2,600 apps, about 3 s from Composio: one refresh at a time for the whole server.
let refreshing: Promise<{ data: CatalogApp[]; updatedAt: Date }> | undefined;

export const CATALOG_MEM_MS = 10 * 60_000;

export let memCatalog:
	| { data: CatalogApp[]; updatedAt: Date; at: number }
	| undefined;

// The raw client: a session lists 50 apps a page (37 s in all), and the SDK's toolkits.get drops the cursor.
async function everyApp() {
	const items: { slug: string; name: string; meta: { logo?: string } }[] = [];
	let cursor: string | undefined;
	do {
		const page = await composio()
			.getClient()
			.toolkits.list({ limit: 1000, cursor });
		items.push(...page.items);
		cursor = page.next_cursor ?? undefined;
	} while (cursor);
	return items;
}

export const refreshCatalog = () => {
	refreshing ??= everyApp()
		.then(async (items) => {
			const data = items
				// Custom MCP toolkits are shared on the free plan; users see only theirs.
				.filter((t) => t.slug !== "composio" && !CUSTOM.test(t.slug))
				.map((t) => ({ slug: t.slug, name: t.name, logo: t.meta.logo }));
			await store("catalog", data);
			memCatalog = { data, updatedAt: new Date(), at: Date.now() };
			return { data, updatedAt: new Date() };
		})
		.finally(() => {
			refreshing = undefined;
		});
	return refreshing;
};

// Custom MCP toolkits (CUSTOM_…) are reachable here only by the user who added them.
export const CUSTOM = /^custom_/i;

export type AppDetails = {
	slug: string;
	name: string;
	logo: string | null;
	description: string;
	tools: { slug: string; name: string; description: string }[];
};

// One Composio fetch per app per day for the whole server; parallel misses share it.
export const loading = new Map<string, Promise<AppDetails>>();

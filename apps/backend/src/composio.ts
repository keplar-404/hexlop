import { Composio } from "@composio/core";
import { appCache } from "@repo/shared/schema";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { viaRedis } from "./redis";

export const composio = () => {
	client ??= new Composio();
	return client;
};

export const appSession = (userId: string) =>
	composio().create(userId, { sandbox: { enable: false } });

// Composio answers kept for a while: in Redis, or in Neon's app_cache without Redis (or with it
// down). A week in Redis: callers judge the age themselves and can serve an old copy.
export const cached = async <T>(key: string) => {
	const hit = await viaRedis("GET", [`cache:${key}`]);
	if (hit !== undefined) {
		if (hit === null) return undefined;
		const { data, at } = JSON.parse(String(hit)) as { data: T; at: number };
		return { data, updatedAt: new Date(at) };
	}
	const [row] = await db.select().from(appCache).where(eq(appCache.key, key));
	return row as { data: T; updatedAt: Date } | undefined;
};

// Both copies: Neon may still hold one from a moment when Redis was down.
export const forget = async (userId: string) => {
	const key = `connected:${userId}`;
	await Promise.all([
		viaRedis("DEL", [`cache:${key}`]),
		db.delete(appCache).where(eq(appCache.key, key)),
	]);
};

export const tooMany = { error: "Too many requests" } as const;

export async function connectedSlugs(userId: string, fresh = false) {
	const key = `connected:${userId}`;
	const hit = fresh ? undefined : await cached<string[]>(key);
	if (hit) {
		// Old: show it now, read Composio in the background for the next visit.
		if (Date.now() - hit.updatedAt.getTime() > CONNECTED_MS)
			void readConnected(userId).catch(() => {});
		return new Set(hit.data);
	}
	return new Set(await readConnected(userId));
}

async function readConnected(userId: string) {
	const data = (await connectedToolkits(userId))
		.filter((t) => t.connection?.connectedAccount?.id)
		.map((t) => t.slug);
	await store(`connected:${userId}`, data);
	return data;
}

// Lazy, so the app and tests load without COMPOSIO_API_KEY.
let client: Composio | undefined;

export const DAY = 86_400_000;

// Backstop for connections made outside this app.
export const CONNECTED_MS = 10 * 60_000;

export const store = async (key: string, data: unknown) => {
	const value = JSON.stringify({ data, at: Date.now() });
	const args = [`cache:${key}`, value, "EX", String(7 * 86_400)];
	if ((await viaRedis("SET", args)) !== undefined) return;
	await db
		.insert(appCache)
		.values({ key, data, updatedAt: new Date() })
		.onConflictDoUpdate({
			target: appCache.key,
			set: { data, updatedAt: new Date() },
		});
};

// Composio returns at most 50 per page.
async function connectedToolkits(userId: string) {
	const session = await appSession(userId);
	const items = [];
	let cursor: string | undefined;
	do {
		const page = await session.toolkits({
			limit: 50,
			cursor,
			isConnected: true,
		});
		items.push(...page.items);
		cursor = page.cursor;
	} while (cursor);
	return items;
}

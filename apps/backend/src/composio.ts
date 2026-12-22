import { Composio } from "@composio/core";
import { appCache } from "@repo/shared/schema";
import { eq } from "drizzle-orm";
import { db } from "./db";

export const composio = () => {
	client ??= new Composio();
	return client;
};

export const appSession = (userId: string) =>
	composio().create(userId, { sandbox: { enable: false } });
export const cached = async <T>(key: string) =>
	(await db.select().from(appCache).where(eq(appCache.key, key)))[0] as
		| { data: T; updatedAt: Date }
		| undefined;

export const forget = (userId: string) =>
	db.delete(appCache).where(eq(appCache.key, `connected:${userId}`));

export const tooMany = { error: "Too many requests" } as const;

export async function connectedSlugs(userId: string, fresh = false) {
	const key = `connected:${userId}`;
	const hit = fresh ? undefined : await cached<string[]>(key);
	if (hit && Date.now() - hit.updatedAt.getTime() <= CONNECTED_MS)
		return new Set(hit.data);
	const data = (await allToolkits(userId, true))
		.filter((t) => t.connection?.connectedAccount?.id)
		.map((t) => t.slug);
	await store(key, data);
	return new Set(data);
}

// Lazy, so the app and tests load without COMPOSIO_API_KEY.
let client: Composio | undefined;

export const DAY = 86_400_000;

// Backstop for connections made outside this app.
export const CONNECTED_MS = 10 * 60_000;

export const store = (key: string, data: unknown) =>
	db
		.insert(appCache)
		.values({ key, data, updatedAt: new Date() })
		.onConflictDoUpdate({
			target: appCache.key,
			set: { data, updatedAt: new Date() },
		});

// Composio returns at most 50 per page.
export async function allToolkits(userId: string, isConnected?: true) {
	const session = await appSession(userId);
	const items = [];
	let cursor: string | undefined;
	do {
		const page = await session.toolkits({ limit: 50, cursor, isConnected });
		items.push(...page.items);
		cursor = page.cursor;
	} while (cursor);
	return items;
}

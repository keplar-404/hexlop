import { and, eq, ne, notInArray } from "drizzle-orm";
import type { Db } from "./db";
import { userMcp } from "./schema-user";

export const MCP_NAME = /^[a-z][a-z0-9-]{1,29}$/;
export const MAX_MCP_PER_USER = 20;
export type McpAuth = "none" | "key" | "oauth";

export const pickedMcp = (raw: unknown): string[] =>
	Array.isArray(raw)
		? [
				...new Set(
					raw.filter(
						(n): n is string => typeof n === "string" && MCP_NAME.test(n),
					),
				),
			].slice(0, MAX_MCP_PER_USER)
		: [];

export function mcpUrlError(raw: string): string | null {
	let url: URL;
	try {
		url = new URL(raw);
	} catch {
		return "That isn't a URL.";
	}
	if (url.protocol !== "https:") return "Use an https:// URL.";
	if (url.username || url.password || /key|token|secret/i.test(url.search))
		return "Don't put a key in the URL: choose API key, and you'll enter it when you connect.";
	if (/^(localhost|[\d.]+|\[.*\])$/.test(url.hostname))
		return "Use the server's public address.";
	return null;
}

// ---- Rows.
export const listMcp = (db: Db, userId: string) =>
	db
		.select({
			name: userMcp.name,
			url: userMcp.url,
			slug: userMcp.slug,
			auth: userMcp.auth,
		})
		.from(userMcp)
		.where(eq(userMcp.userId, userId));

// Free plan shares toolkits per URL, so hide slugs only other users added.
export async function hiddenCustom(db: Db, userId: string) {
	const mine = db
		.select({ slug: userMcp.slug })
		.from(userMcp)
		.where(eq(userMcp.userId, userId));
	const rows = await db
		.selectDistinct({ slug: userMcp.slug })
		.from(userMcp)
		.where(and(ne(userMcp.userId, userId), notInArray(userMcp.slug, mine)));
	return rows.map((r) => r.slug);
}

export async function slugInUse(db: Db, slug: string) {
	const [row] = await db
		.select({ slug: userMcp.slug })
		.from(userMcp)
		.where(eq(userMcp.slug, slug))
		.limit(1);
	return !!row;
}

// ---- Composio Custom MCP API (v3.1); the SDK has no methods for it.

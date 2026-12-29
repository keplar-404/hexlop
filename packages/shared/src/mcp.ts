import { and, eq, ne, notInArray } from "drizzle-orm";
import type { Db } from "./db";
import { httpsUrl } from "./public-url";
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
	const url = httpsUrl(raw);
	if (typeof url === "string") return url;
	if (url.username || url.password || /key|token|secret/i.test(url.search))
		return "Don't put a key in the URL: choose API key, and you'll enter it when you connect.";
	if (/^(localhost|[\d.]+|\[.*\])$/.test(url.hostname))
		return "Use the server's public address.";
	return null;
}

// Composio's reason for a refusal, or what to pick when "How it connects" was the wrong choice.
export function refusal(auth: McpAuth, reason: string) {
	if (auth === "none" && /authentication failed/i.test(reason))
		return "This server needs a key or a sign-in. Choose API key or Sign in.";
	if (auth === "oauth" && /auth metadata/i.test(reason))
		return "This server has no sign-in Hexlop can use. Choose No sign-in or API key.";
	return `Composio refused the server: ${reason}`;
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

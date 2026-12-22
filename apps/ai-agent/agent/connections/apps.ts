import { setCapped } from "@repo/shared/capped";
import { hiddenCustom } from "@repo/shared/mcp";
import { defineDynamic, defineMcpClientConnection } from "eve/connections";
import { appUserId, db } from "../lib/db";
import { modeOf } from "../lib/mode";

const sessions = new Map<string, { url: string; at: number }>();
const SESSION_MS = 60 * 60_000;
const MAX_SESSIONS = 1_000;

export default defineDynamic(async (ctx) => {
	const userId = appUserId(ctx.session.auth.current);
	if (!userId || modeOf(ctx.session) === "plan") return null;
	const hidden = ctx.turn
		? await ctx.memo(`hidden:${ctx.turn.id}`, () => hiddenCustom(db(), userId))
		: [];
	// The memo keeps only the session URL, never the key. Composio down or a bad key: this turn
	// runs without app tools instead of failing (a failed memo isn't kept, so the next turn retries).
	const session = await ctx
		.memo(`${userId}:${hidden.join(",")}`, async () => {
			// Reused across chats: a new Composio session costs ~0.8 s per new chat.
			// shortcut: per process; a deploy or restart makes one new session per user.
			const key = `${userId}:${hidden.join(",")}`;
			const hit = sessions.get(key);
			if (hit && Date.now() - hit.at < SESSION_MS) return { url: hit.url };
			const { Composio } = await import("@composio/core");
			const session = await new Composio({
				// No npm lookup or analytics call on each new session.
				disableVersionCheck: true,
				allowTracking: false,
			}).create(userId, {
				mcp: true,
				sandbox: { enable: false },
				...(hidden.length ? { toolkits: { disable: hidden } } : {}),
			});
			setCapped(
				sessions,
				key,
				{ url: session.mcp.url, at: Date.now() },
				MAX_SESSIONS,
			);
			return { url: session.mcp.url };
		})
		.catch((error) => {
			console.error("composio session failed; no app tools this turn", error);
			return null;
		});
	if (!session) return null;
	const { url } = session;
	return defineMcpClientConnection({
		url,
		description:
			"The user's own apps (Gmail, Calendar, Slack, Notion, GitHub, Airtable, Sheets and 2,500+ more) and the MCP servers they added in Settings (toolkits named CUSTOM_…): search for actions and run them.",
		instanceKey: userId,
		tools: { block: ["COMPOSIO_MANAGE_CONNECTIONS"] },
		headers: { "x-api-key": process.env.COMPOSIO_API_KEY ?? "" },
	});
});

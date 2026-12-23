import { RETURN_TO } from "@repo/shared/paths";
import { userMcp } from "@repo/shared/schema-user";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { webUrl } from "./auth";
import { composio, forget } from "./composio";

export const mine = (userId: string, name: string) =>
	and(eq(userMcp.userId, userId), eq(userMcp.name, name));

// Where Composio sends the user back to.
export const returnTo = z.string().regex(RETURN_TO);

export async function connectLink(userId: string, slug: string, back: string) {
	// Re-read connections when the user comes back from Composio.
	await forget(userId);
	const session = await composio().create(userId, {
		toolkits: [slug],
		sandbox: { enable: false },
	});
	const request = await session.authorize(slug, {
		callbackUrl: `${webUrl}${back}`,
	});
	return request.redirectUrl ?? null;
}

export const view = (
	r: { name: string; url: string; auth: string; slug: string },
	on: Set<string>,
) => ({
	name: r.name,
	host: new URL(r.url).host,
	auth: r.auth as "none" | "key" | "oauth",
	connected: r.auth === "none" || on.has(r.slug.toLowerCase()),
});

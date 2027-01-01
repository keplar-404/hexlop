import { and, eq } from "drizzle-orm";
import type { Db } from "./db";
import { decryptKey } from "./provider-keys";
import { userProviderKey } from "./schema-user";

// The OpenRouter key a user saved in Settings, if any. Work on it is billed to them by OpenRouter, so it
// costs no credits. Only for the server: never log it or keep it in saved state.
export async function ownOpenRouterKey(db: Db, userId: string) {
	const [row] = await db
		.select({ sealed: userProviderKey.sealed })
		.from(userProviderKey)
		.where(
			and(
				eq(userProviderKey.userId, userId),
				eq(userProviderKey.provider, "openrouter"),
			),
		);
	if (!row) return undefined;
	const { apiKey } = JSON.parse(decryptKey(userId, "openrouter", row.sealed));
	return (apiKey as string) || undefined;
}

// The user's own provider keys: read sealed, decrypted only here, never returned to the model.

import { decryptKey } from "@repo/shared/provider-keys";
import type { CatalogProvider } from "@repo/shared/providers";
import { userProviderKey } from "@repo/shared/schema-user";
import { and, eq } from "drizzle-orm";
import { db } from "./db";
import type { Creds } from "./providers";

export async function savedCreds(userId: string, provider: string) {
	const [row] = await db()
		.select({ sealed: userProviderKey.sealed, config: userProviderKey.config })
		.from(userProviderKey)
		.where(
			and(
				eq(userProviderKey.userId, userId),
				eq(userProviderKey.provider, provider),
			),
		);
	return row ?? null;
}

// Which providers they saved, without any secret.
export const savedProviders = (userId: string) =>
	db()
		.select({
			provider: userProviderKey.provider,
			config: userProviderKey.config,
		})
		.from(userProviderKey)
		.where(eq(userProviderKey.userId, userId));

export async function ownCreds(
	userId: string,
	p: CatalogProvider,
): Promise<Creds | { error: string }> {
	const saved = await savedCreds(userId, p.id);
	if (!saved)
		return {
			error: `Add your ${p.name} key in Settings > Model providers, or pick a Hexlop model.`,
		};
	return {
		secret: JSON.parse(decryptKey(userId, p.id, saved.sealed)),
		config: saved.config,
	};
}

// The image providers parseMediaRef("image") allows.
export async function ownImageModel(p: CatalogProvider, id: string, c: Creds) {
	const apiKey = c.secret.apiKey;
	if (!apiKey) throw new Error(`Missing API key for ${p.name}.`);
	if (p.id === "openai")
		return (await import("@ai-sdk/openai")).createOpenAI({ apiKey }).image(id);
	if (p.id === "xai")
		return (await import("@ai-sdk/xai")).createXai({ apiKey }).image(id);
	return (await import("@openrouter/ai-sdk-provider"))
		.createOpenRouter({ apiKey })
		.imageModel(id);
}

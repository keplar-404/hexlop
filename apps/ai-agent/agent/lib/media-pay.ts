import { ownOpenRouterKey } from "@repo/shared/own-openrouter";
import { db } from "./db";
import { holdMedia, NO_CREDITS, overQuota } from "./media";
import { DAILY } from "./media-source";

const nothing = async () => {};
type Payment = {
	// The user's own key, for openrouter(); undefined: ours.
	key: string | undefined;
	pay: (usd: number, note: string) => Promise<unknown>;
	free: () => Promise<unknown>;
};
export const ownPays = (key: string): Payment => ({
	key,
	pay: nothing,
	free: nothing,
});

// Who pays for OpenRouter work that has no model picker (speech, music, transcripts…): the user's own key
// when they saved one, with no credits and no daily limit of ours; else their credits.
export async function payFor(
	userId: string,
	usd: number,
	limit?: { kind: Parameters<typeof overQuota>[1]; amount: number },
	keyOf = (id: string) => ownOpenRouterKey(db(), id),
): Promise<Payment | { error: string }> {
	const key = await keyOf(userId);
	if (key) return ownPays(key);
	if (limit && (await overQuota(userId, limit.kind, limit.amount)))
		return { error: DAILY };
	const hold = await holdMedia(userId, usd);
	return hold ? { key, ...hold } : { error: NO_CREDITS };
}

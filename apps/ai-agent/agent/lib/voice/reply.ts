import { ownOpenRouterKey } from "@repo/shared/own-openrouter";
import { db } from "../db";
import { holdMedia, NO_CREDITS } from "../media";
import { ownPays } from "../media-pay";
import { speakModel } from "./speak-model";

const USD = 0.002;

// One answer in a call, on the user's own OpenRouter key or paid in credits at its real cost; cut off before the bill came, at the estimate.
export async function answer(
	userId: string,
	...[messages, onSound, signal, only]: Parameters<typeof speakModel>
) {
	const key = await ownOpenRouterKey(db(), userId);
	const early: Buffer[] = [];
	let paid = false;
	const broke = new AbortController();
	// Asked at once, so nobody waits for the credits; heard only when there are some.
	const reply = speakModel(
		messages,
		(piece) => (paid ? onSound(piece) : early.push(piece)),
		AbortSignal.any([signal, broke.signal]),
		only,
		key,
	);
	reply.catch(() => {});
	const hold = key ? ownPays(key) : await holdMedia(userId, USD);
	if (!hold) {
		broke.abort();
		throw new Error(NO_CREDITS);
	}
	try {
		paid = true;
		for (const piece of early) onSound(piece);
		const { usd, ...said } = await reply;
		await hold.pay(usd, "Call");
		return said;
	} finally {
		await hold.free();
	}
}

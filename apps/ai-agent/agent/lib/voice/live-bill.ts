import { settle } from "@repo/shared/credit-holds";
import { mediaCredits } from "@repo/shared/credit-prices";
import { db } from "../db";
import { holdMedia, NO_CREDITS } from "../media";

// Enough for the next answers.
const START_USD = 0.01;
// Only when the line never said what it cost; measured about $0.03.
const USD_PER_MINUTE = 0.05;

// Pays for an open line as it goes: the line tells its cost so far after every answer. That money is
// already spent, so it is charged even when it takes the user below zero; only then does the call end.
export function newBill(userId: string, pay = charge, check = assertCanPay) {
	const id = `call:${crypto.randomUUID()}`;
	const started = Date.now();
	let spent = 0;
	// Each part keeps its amount and key until it is saved: a retry can't charge it twice, or lose what
	// came after it.
	const unpaid: { usd: number; key: string }[] = [];
	let last: Promise<unknown> = Promise.resolve();
	const settleUp = (usd: number) => {
		unpaid.push({ usd: usd - spent, key: `${id}:${spent}` });
		spent = usd;
		return again();
	};
	// One after the other. What could not be saved is tried again with the next.
	const again = () => {
		last = last
			.catch(() => {})
			.then(async () => {
				for (let part = unpaid[0]; part; part = unpaid[0]) {
					await pay(userId, part.usd, part.key);
					unpaid.shift();
				}
			});
		return last;
	};
	return {
		// Throws when nothing is left for the next answer.
		async upTo(usd: number) {
			if (!(usd > spent)) return;
			await settleUp(usd);
			await check(userId);
		},
		// The line can break off before its first bill.
		close: () =>
			spent
				? again()
				: settleUp(((Date.now() - started) / 60_000) * USD_PER_MINUTE),
	};
}

const charge = (userId: string, usd: number, key: string) =>
	settle(db(), userId, key, key, mediaCredits(usd), "media", "Call");

export async function assertCanPay(userId: string) {
	const hold = await holdMedia(userId, START_USD);
	if (!hold) throw new Error(NO_CREDITS);
	await hold.free();
}

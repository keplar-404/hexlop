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
	let paid = 0;
	let last: Promise<unknown> = Promise.resolve();
	// One after the other. What could not be saved is charged with the next.
	const settleUp = () => {
		last = last
			.catch(() => {})
			.then(async () => {
				const due = spent;
				if (due <= paid) return;
				// The same key for the same part: a retry can't charge it twice.
				await pay(userId, due - paid, `${id}:${paid}`);
				paid = due;
			});
		return last;
	};
	return {
		// Throws when nothing is left for the next answer.
		async upTo(usd: number) {
			if (!(usd > spent)) return;
			spent = usd;
			await settleUp();
			await check(userId);
		},
		close() {
			// The line can break off before its first bill.
			spent ||= ((Date.now() - started) / 60_000) * USD_PER_MINUTE;
			return settleUp();
		},
	};
}

const charge = (userId: string, usd: number, key: string) =>
	settle(db(), userId, key, key, mediaCredits(usd), "media", "Call");

export async function assertCanPay(userId: string) {
	const hold = await holdMedia(userId, START_USD);
	if (!hold) throw new Error(NO_CREDITS);
	await hold.free();
}

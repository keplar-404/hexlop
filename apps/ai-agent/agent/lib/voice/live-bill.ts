import { holdMedia, NO_CREDITS } from "../media";

// Enough for the first answers.
const START_USD = 0.01;
// Only when the line never said what it cost; measured about $0.03.
const USD_PER_MINUTE = 0.05;

// Pays for an open line as it goes: the line tells its cost so far after every answer.
export function newBill(userId: string, pay = payNow) {
	const started = Date.now();
	let paid = 0;
	let last: Promise<unknown> = Promise.resolve();
	const upTo = (usd: number) => {
		const more = usd - paid;
		if (!(more > 0)) return last;
		paid = usd;
		// One after the other, or two could spend the same credits.
		last = last.then(() => pay(userId, more));
		return last;
	};
	return {
		upTo,
		// The line can break off before its first bill.
		close: () =>
			paid ? last : upTo(((Date.now() - started) / 60_000) * USD_PER_MINUTE),
	};
}

async function payNow(userId: string, usd: number) {
	const hold = await holdMedia(userId, usd);
	if (!hold) throw new Error(NO_CREDITS);
	try {
		await hold.pay(usd, "Call");
	} finally {
		await hold.free();
	}
}

export async function assertCanPay(userId: string) {
	const hold = await holdMedia(userId, START_USD);
	if (!hold) throw new Error(NO_CREDITS);
	await hold.free();
}

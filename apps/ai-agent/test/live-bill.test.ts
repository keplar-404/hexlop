import { expect, test } from "bun:test";
import { newBill } from "../agent/lib/voice/live-bill";

const cents = (paid: number[]) => paid.map((p) => Math.round(p * 100));

test("a live line is paid once, by what it cost so far", async () => {
	const paid: number[] = [];
	const bill = newBill(
		"u",
		async (_user, usd) => void paid.push(usd),
		async () => {},
	);
	await bill.upTo(0.01);
	await bill.upTo(0.01);
	await bill.upTo(0.03);
	await bill.upTo(Number.NaN);
	await bill.close();
	expect(cents(paid)).toEqual([1, 2]);
});

test("out of credits: what was spent is still charged, once, and the call ends", async () => {
	const paid: number[] = [];
	const bill = newBill(
		"u",
		async (_user, usd) => void paid.push(usd),
		async () => {
			throw new Error("out of credits");
		},
	);
	expect(bill.upTo(0.05)).rejects.toThrow("out of credits");
	await bill.close();
	expect(cents(paid)).toEqual([5]);
});

test("a charge that could not be saved is tried again under the same key", async () => {
	const tries: [number, string][] = [];
	const bill = newBill(
		"u",
		async (_user, usd, key) => {
			tries.push([Math.round(usd * 100), key]);
			if (tries.length === 1) throw new Error("database away");
		},
		async () => {},
	);
	await bill.upTo(0.02).catch(() => {});
	// More was spent before the retry: a part of its own, or it would be lost under the old key.
	await bill.upTo(0.05);
	await bill.close();
	expect(tries.map(([usd]) => usd)).toEqual([2, 2, 3]);
	expect(tries[0]?.[1]).toBe(tries[1]?.[1]);
	expect(tries[2]?.[1]).not.toBe(tries[1]?.[1]);
});

test("a line that never told its cost is still paid", async () => {
	const paid: number[] = [];
	const bill = newBill("u", async (_user, usd) => void paid.push(usd));
	await Bun.sleep(5);
	await bill.close();
	expect(paid).toHaveLength(1);
	expect(paid[0]).toBeGreaterThan(0);
});

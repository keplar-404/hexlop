import { expect, test } from "bun:test";
import { newBill } from "../agent/lib/voice/live-bill";

test("a live line is paid once, by what it cost so far", async () => {
	const paid: number[] = [];
	const bill = newBill("u", async (_user, usd) => void paid.push(usd));
	await bill.upTo(0.01);
	await bill.upTo(0.01);
	await bill.upTo(0.03);
	await bill.upTo(Number.NaN);
	await bill.close();
	expect(paid.map((p) => +p.toFixed(3))).toEqual([0.01, 0.02]);
});

test("a line that never told its cost is still paid", async () => {
	const paid: number[] = [];
	const bill = newBill("u", async (_user, usd) => void paid.push(usd));
	await Bun.sleep(5);
	await bill.close();
	expect(paid).toHaveLength(1);
	expect(paid[0]).toBeGreaterThan(0);
});

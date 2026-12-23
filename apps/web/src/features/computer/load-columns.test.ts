import { expect, test } from "bun:test";
import { agoText, COLS, columnsOf } from "./load-columns";

test("readings land in 10-second columns counted back from the newest one", () => {
	const end = 1_000_000;
	const cols = columnsOf([
		{ t: end - 11 * 60_000, cpu: 99, mem: 99 }, // older than the chart: left out
		{ t: end - 60_000, cpu: 40, mem: 10 },
		{ t: end - 5_000, cpu: 10, mem: 20 },
		{ t: end, cpu: 30, mem: 40 },
	]);
	expect(cols).toHaveLength(COLS);
	expect(cols.at(-1)).toMatchObject({ cpu: 20, mem: 30, ago: 0, at: end });
	expect(cols.at(-7)).toMatchObject({ cpu: 40, mem: 10, ago: 60_000 });
	expect(cols.filter(Boolean)).toHaveLength(2);
	expect(columnsOf([]).some(Boolean)).toBe(false);
});

test("times read like speech", () => {
	expect([0, 40_000, 180_000, 200_000].map(agoText)).toEqual([
		"Now",
		"40 sec ago",
		"3 min ago",
		"3 min 20 sec ago",
	]);
});

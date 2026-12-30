// A due routine whose run could not even be created is tried again at the next tick.
import { afterAll, beforeEach, expect, mock, test } from "bun:test";

const due = new Date("2026-12-29T09:00:00Z");
const saves: Record<string, unknown>[] = [];
let createFails = true;

// Any chain of drizzle calls, resolving to `rows`.
const chain = (rows: unknown[]): unknown =>
	Object.assign(Promise.resolve(rows), {
		from: () => chain(rows),
		where: () => chain(rows),
		orderBy: () => chain(rows),
		limit: () => chain(rows),
		returning: () => chain(rows),
	});
const once = {
	id: "r1",
	userId: "u1",
	name: "Remind me",
	instructions: "Say hi",
	startAt: "2026-12-29T09:00",
	repeat: "once",
	timezone: "UTC",
	nextRunAt: due,
};
const real = { ...(await import("../agent/lib/db")) };
mock.module("../agent/lib/db", () => ({
	...real,
	db: () => ({
		select: () => chain([once]),
		update: () => ({
			set: (values: Record<string, unknown>) => {
				saves.push(values);
				return chain([{ id: "r1" }]);
			},
		}),
		execute: async () => {
			if (createFails) throw new Error("db down");
		},
	}),
}));
afterAll(() => {
	mock.module("../agent/lib/db", () => real);
});
const { default: schedule } = await import("../agent/schedules/routines");
const tick = (send: () => Promise<unknown>) =>
	(schedule as unknown as { run: (c: unknown) => Promise<void> }).run({
		to: () => ({ send }),
		waitUntil: () => {},
	});

beforeEach(() => {
	saves.length = 0;
	createFails = true;
});

test("a one-time routine keeps its time when its run could not be created", async () => {
	await tick(async () => ({ sessionId: "s" }));
	expect(saves).toEqual([{ nextRunAt: null }, { nextRunAt: due }]);
});

test("a run that was created but not sent shows as failed and is not run twice", async () => {
	createFails = false;
	await tick(async () => {
		throw new Error("eve down");
	});
	expect(saves[0]).toEqual({ nextRunAt: null });
	expect(saves[1]).toMatchObject({ status: "failed" });
	expect(saves).toHaveLength(2);
});

test("a started run is not started again", async () => {
	createFails = false;
	await tick(async () => ({ sessionId: "s" }));
	expect(saves).toEqual([{ nextRunAt: null }]);
});

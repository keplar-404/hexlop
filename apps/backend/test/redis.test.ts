import { expect, test } from "bun:test";
import { limited } from "../src/redis";

// No REDIS_URL in CI: the limit counts in this process. With TEST_REDIS_URL set the same
// test runs against a real Redis (start the test with REDIS_URL=$TEST_REDIS_URL).
test("a limit lets `max` calls through in its window, then refuses", async () => {
	const key = `test:${crypto.randomUUID()}`;
	const results = [];
	for (let i = 0; i < 4; i++) results.push(await limited(key, 3, 60_000));
	expect(results).toEqual([false, false, false, true]);
});

test("a new window starts after the old one ends", async () => {
	const key = `test:${crypto.randomUUID()}`;
	expect(await limited(key, 1, 50)).toBe(false);
	expect(await limited(key, 1, 50)).toBe(true);
	await Bun.sleep(80);
	expect(await limited(key, 1, 50)).toBe(false);
});

import { expect, test } from "bun:test";

process.env.DATABASE_URL ??= "postgres://u:p@localhost/none"; // never reached with Redis on
const { limited, quota } = await import("../src/redis");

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

test.skipIf(!process.env.REDIS_URL)(
	"a quota counts amounts, and the app cache lives in Redis",
	async () => {
		const id = crypto.randomUUID();
		expect(await quota(`test:${id}`, 1000, 60_000, 900)).toBe(false);
		expect(await quota(`test:${id}`, 1000, 60_000, 0)).toBe(false);
		expect(await quota(`test:${id}`, 1000, 60_000, 200)).toBe(true);

		const { cached, forget, store } = await import("../src/composio");
		const key = `connected:${id}`;
		expect(await cached(key)).toBeUndefined();
		await store(key, ["gmail"]);
		const hit = await cached<string[]>(key);
		expect(hit?.data).toEqual(["gmail"]);
		expect(Date.now() - (hit?.updatedAt.getTime() ?? 0)).toBeLessThan(5000);
		await forget(id);
		expect(await cached(key)).toBeUndefined();
	},
);

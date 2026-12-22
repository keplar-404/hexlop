import { overLimitInMemory } from "@repo/shared/rate-limit";

// Bun's built-in client, typed here rather than imported from "bun": the web app imports this
// API's types, and "bun" would bring Bun's global types (its Response) along.
export type Redis = {
	send(cmd: string, args: string[]): Promise<unknown>;
	incr(key: string): Promise<number>;
	lpush(key: string, value: string): Promise<number>;
};
export const newRedis = (url: string) =>
	new (
		globalThis as unknown as { Bun: { RedisClient: new (u: string) => Redis } }
	).Bun.RedisClient(url);

// Shared state for backend replicas: rate limits and the job queue (jobs.ts). Without REDIS_URL
// (local dev, one replica) everything stays in this process's memory.
let client: Redis | null | undefined;
export function redis() {
	if (client === undefined)
		client = process.env.REDIS_URL ? newRedis(process.env.REDIS_URL) : null;
	return client;
}

// True when `key` went over `max` calls in `windowMs`, counted across every replica. The window
// is set before counting (SET NX PX), so a crash can't leave a key without an expiry.
// Redis down: this process's own count, so requests still go through.
export async function limited(key: string, max: number, windowMs: number) {
	const r = redis();
	if (!r) return overLimitInMemory(key, max, windowMs);
	try {
		const k = `rl:${key}`;
		await r.send("SET", [k, "0", "PX", String(windowMs), "NX"]);
		return (await r.incr(k)) > max;
	} catch (e) {
		console.error("redis rate limit failed", e);
		return overLimitInMemory(key, max, windowMs);
	}
}

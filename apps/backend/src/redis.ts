import { overLimitInMemory } from "@repo/shared/rate-limit";

// Bun's built-in client, typed here rather than imported from "bun": the web app imports this
// API's types, and "bun" would bring Bun's global types (its Response) along.
export type Redis = {
	send(cmd: string, args: string[]): Promise<unknown>;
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

// Counts a call and starts the window in one atomic step. A key that somehow has no expiry
// gets one, so a limit can never stick.
const COUNT = `local n = redis.call('INCR', KEYS[1])
if redis.call('PTTL', KEYS[1]) < 0 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
return n`;

// True when `key` went over `max` calls in `windowMs`, counted across every replica.
// Redis down: this process's own count, so requests still go through.
export async function limited(key: string, max: number, windowMs: number) {
	const r = redis();
	if (!r) return overLimitInMemory(key, max, windowMs);
	try {
		const n = await r.send("EVAL", [COUNT, "1", `rl:${key}`, String(windowMs)]);
		return Number(n) > max;
	} catch (e) {
		console.error("redis rate limit failed", e);
		return overLimitInMemory(key, max, windowMs);
	}
}

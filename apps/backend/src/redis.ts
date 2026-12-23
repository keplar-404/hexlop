import { DAY_MS, overLimit, overLimitInMemory } from "@repo/shared/rate-limit";
import { db } from "./db";

// Bun's built-in client, typed here rather than imported from "bun": the web app imports this
// API's types, and "bun" would bring Bun's global types (its Response) along.
export type Redis = {
	send(cmd: string, args: string[]): Promise<unknown>;
	lpush(key: string, value: string): Promise<number>;
};
// maxRetries: Bun's default gives up for good after about 30 s; this keeps reconnecting.
export const newRedis = (url: string) =>
	new (
		globalThis as unknown as {
			Bun: { RedisClient: new (u: string, o: { maxRetries: number }) => Redis };
		}
	).Bun.RedisClient(url, { maxRetries: 1_000_000_000 });

// Shared state for backend replicas: rate limits and the job queue (jobs.ts). Without REDIS_URL
// (local dev, one replica) everything stays in this process's memory.
let client: Redis | null | undefined;
export function redis() {
	if (client === undefined)
		client = process.env.REDIS_URL ? newRedis(process.env.REDIS_URL) : null;
	return client;
}

// One command, or undefined when there is no Redis or it doesn't answer within a second (the caller
// uses Neon or memory instead). Without the limit Bun holds commands for a minute while reconnecting.
export async function viaRedis(cmd: string, args: string[]) {
	const r = redis();
	if (!r) return undefined;
	let timer: ReturnType<typeof setTimeout> | undefined;
	try {
		return await Promise.race([
			r.send(cmd, args),
			new Promise<never>((_, no) => {
				timer = setTimeout(() => no(new Error("no answer in 1 s")), 1000);
			}),
		]);
	} catch (e) {
		console.error("redis failed", cmd, e);
		return undefined;
	} finally {
		clearTimeout(timer);
	}
}

// Counts a call and starts the window in one atomic step. A key that somehow has no expiry
// gets one, so a limit can never stick.
const COUNT = `local n = redis.call('INCRBY', KEYS[1], ARGV[2])
if redis.call('PTTL', KEYS[1]) < 0 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
return n`;

const count = async (key: string, windowMs: number, by = 1) => {
	const args = [COUNT, "1", `rl:${key}`, String(windowMs), String(by)];
	const n = await viaRedis("EVAL", args);
	return n === undefined ? undefined : Number(n);
};

// True when `key` went over `max` calls in `windowMs`, counted across every replica.
// Redis down: this process's own count, so requests still go through.
export async function limited(key: string, max: number, windowMs: number) {
	const n = await count(key, windowMs);
	return n === undefined ? overLimitInMemory(key, max, windowMs) : n > max;
}

// For quotas that cost us money or storage: without Redis (or with it down) the count moves to
// Neon instead of this process, so it stays shared. Daily ones (uploads, voice, avatars) are always
// in Neon: with two counters, a Redis outage would hand out a second day's allowance.
export async function quota(
	key: string,
	max: number,
	windowMs: number,
	by = 1,
) {
	const n = windowMs < DAY_MS ? await count(key, windowMs, by) : undefined;
	return n === undefined ? overLimit(db, key, max, windowMs, by) : n > max;
}

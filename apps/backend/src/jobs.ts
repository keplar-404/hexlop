import { billComputer } from "@repo/shared/computer-billing";
import { db } from "./db";
import { newRedis, redis } from "./redis";

// A small job queue on Redis for work a webhook shouldn't wait on: the webhook answers at once
// and a worker on any replica runs the job, retrying with backoff (5 tries, then logged and
// dropped). Without Redis a job runs inline. Jobs must be idempotent: a job can run twice.
type Job = { kind: "bill-computer"; userId: string; tries?: number };

const QUEUE = "jobs";
const MAX_TRIES = 5;
const run = (job: Job) => billComputer(db, job.userId);

export async function enqueue(job: Job) {
	const r = redis();
	if (!r) return run(job);
	await r.lpush(QUEUE, JSON.stringify(job));
}

// shortcut: a job taken by a replica that dies mid-run is lost. Fine for billing, which
// billComputer catches up on the user's next start or usage read; add a processing list if not.
export async function startWorker() {
	const url = process.env.REDIS_URL;
	const r = redis();
	if (!url || !r) return;
	const conn = newRedis(url); // BRPOP blocks its connection
	for (;;) {
		const got = (await conn
			.send("BRPOP", [QUEUE, "5"])
			.catch(() => new Promise((r) => setTimeout(r, 1000)))) as
			| [string, string]
			| null
			| undefined;
		if (!got) continue;
		const job = JSON.parse(got[1]) as Job;
		try {
			await run(job);
		} catch (e) {
			const tries = (job.tries ?? 0) + 1;
			if (tries >= MAX_TRIES) console.error("job dropped", job, e);
			else
				setTimeout(
					() => void r.lpush(QUEUE, JSON.stringify({ ...job, tries })),
					1000 * 2 ** tries,
				);
		}
	}
}

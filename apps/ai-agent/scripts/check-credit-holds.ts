// Checks credit holds against the real database with a throwaway user (deleted after): parallel reserves, retries, expiry, overshoot.
// Run: bun --env-file=../../.env scripts/check-credit-holds.ts

import { reserve, settle } from "@repo/shared/credit-holds";
import { credits } from "@repo/shared/credits";
import { sql } from "drizzle-orm";
import { db } from "../agent/lib/db";

const u = "zz-test-holds",
	d = db();
const first = async <T>(q: ReturnType<typeof sql>) => {
	const r = (await d.execute(q)) as unknown as { rows?: T[] } & T[];
	return (r.rows ?? r)[0];
};
const row = () =>
	first<{ monthly: number; extra: number; held: number }>(
		sql`select monthly, extra, held from user_credit where user_id=${u}`,
	);
const sumHolds = async () =>
	(
		await first<{ s: number }>(
			sql`select coalesce(sum(amount),0)::int s from credit_hold where user_id=${u}`,
		)
	).s;
const ok = (c: boolean, m: string) => {
	console.log(c ? "PASS" : "FAIL", m);
	if (!c) process.exitCode = 1;
};
try {
	await credits(d, u); // makes the row: 1000 monthly
	await d.execute(
		sql`update user_credit set monthly = 100, extra = 0 where user_id=${u}`,
	);
	// 1. 8 parallel turns ask 30 each on 100 credits
	const got = await Promise.all(
		[...Array(8)].map((_, i) => reserve(d, u, `t${i}`, `t${i}:0`, 30)),
	);
	const total = got.reduce((a, b) => a + b, 0);
	ok(
		total === 100,
		`parallel: granted ${got.join(",")} = ${total} (want 100, never more)`,
	);
	ok(
		(await row()).held === 100 && (await sumHolds()) === 100,
		"held column matches hold rows",
	);
	// 2. retry of the same id returns the same, holds nothing more
	const again = await reserve(d, u, "t0", "t0:0", 30);
	ok(
		again === got[0] && (await row()).held === 100,
		`idempotent reserve: ${again}`,
	);
	// 3. out of credits
	ok((await reserve(d, u, "t9", "t9:0", 30)) === 0, "no credits left -> 0");
	// 4. settle real cost 25 on t0, retry settle
	await settle(d, u, "t0", "chat:t0", 25, "chat");
	await settle(d, u, "t0", "chat:t0", 25, "chat");
	let r = await row();
	ok(
		r.monthly === 75 && r.held === 100 - got[0],
		`settle once: monthly ${r.monthly}, held ${r.held}`,
	);
	// 5. release others with cost 0
	for (let i = 1; i < 8; i++)
		await settle(d, u, `t${i}`, `chat:t${i}`, 0, "chat");
	r = await row();
	ok(
		r.held === 0 && (await sumHolds()) === 0 && r.monthly === 75,
		`released: held ${r.held}`,
	);
	// 6. expired hold is reclaimed by the next reserve
	ok((await reserve(d, u, "x", "x:0", 75, 1)) === 75, "short hold taken");
	await new Promise((res) => setTimeout(res, 50));
	ok(
		(await reserve(d, u, "y", "y:0", 75)) === 75,
		"expired hold freed for new work",
	);
	ok(
		(await row()).held === 75 && (await sumHolds()) === 75,
		"held consistent after expiry",
	);
	// 7. overshoot: settle more than held goes into extra
	await settle(d, u, "y", "chat:y", 90, "chat");
	r = await row();
	ok(
		r.monthly === 0 && r.extra === -15 && r.held === 0,
		`overshoot: monthly ${r.monthly} extra ${r.extra}`,
	);
	// 8. a bad cost throws and changes nothing
	const bad = await settle(d, u, "z", "chat:z", Number.NaN, "chat").then(
		() => false,
		() => true,
	);
	const after = await row();
	ok(
		bad && after.monthly === 0 && after.extra === -15,
		"NaN cost refused, balance unchanged",
	);
} finally {
	await d.execute(sql`delete from credit_hold where user_id=${u}`);
	await d.execute(sql`delete from credit_ledger where user_id=${u}`);
	await d.execute(sql`delete from user_credit where user_id=${u}`);
}

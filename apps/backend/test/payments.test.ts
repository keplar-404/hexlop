// Test payments module: real routes on a real database with throwaway users (deleted after).
// Skipped unless TEST_DATABASE_URL. Delete with the module.
import { afterAll, describe, expect, test } from "bun:test";
import { exportJWK, generateKeyPair, SignJWT } from "jose";

const dbUrl = process.env.TEST_DATABASE_URL;

const { publicKey, privateKey } = await generateKeyPair("EdDSA");
const jwk = { ...(await exportJWK(publicKey)), alg: "EdDSA", kid: "test" };
const keys = Bun.serve({
	port: 0,
	fetch: () => Response.json({ keys: [jwk] }),
});
const issuer = `http://localhost:${keys.port}`;
const tokenFor = (sub: string) =>
	new SignJWT({ email: "t@example.com" })
		.setProtectedHeader({ alg: "EdDSA", kid: "test" })
		.setSubject(sub)
		.setIssuer(issuer)
		.setAudience(issuer)
		.setExpirationTime("5m")
		.sign(privateKey);

const users = Array.from({ length: 4 }, () => `zz-pay-${crypto.randomUUID()}`);

describe.skipIf(!dbUrl)("test payments (TEST_DATABASE_URL)", async () => {
	process.env.DATABASE_URL = dbUrl;
	process.env.NEON_AUTH_JWKS_URL = `${issuer}/jwks`;
	process.env.K4_TEST_PAYMENTS = "1";
	const { default: server } = await import("../src/index");
	const { db, pool } = await import("../src/db");
	const { credits } = await import("@repo/shared/credits");
	const { reserve, settle } = await import("@repo/shared/credit-holds");
	const { sql } = await import("drizzle-orm");

	const call = async (user: string | null, body: unknown, raw?: string) =>
		server.fetch(
			new Request("http://api.test/api/me/test-payments", {
				method: "POST",
				headers: {
					"content-type": "application/json",
					...(user ? { authorization: `Bearer ${await tokenFor(user)}` } : {}),
				},
				body: raw ?? JSON.stringify(body),
			}),
		);
	const buy = (user: string, item: string) => call(user, { item });
	const row = async (u: string) => {
		const r = (await db.execute(
			sql`select plan, monthly, extra, held, period_end from user_credit where user_id = ${u}`,
		)) as unknown as { rows: Record<string, unknown>[] };
		return r.rows[0] as {
			plan: string;
			monthly: number;
			extra: number;
			held: number;
			period_end: Date | string;
		};
	};
	const ledger = async (u: string) => {
		const r = (await db.execute(
			sql`select reason, delta, note from credit_ledger where user_id = ${u} order by created_at`,
		)) as unknown as {
			rows: { reason: string; delta: number; note: string }[];
		};
		return r.rows;
	};
	const usage = async (u: string) =>
		(
			await server.fetch(
				new Request("http://api.test/api/me/usage", {
					headers: { authorization: `Bearer ${await tokenFor(u)}` },
				}),
			)
		).json();

	afterAll(async () => {
		for (const u of users) {
			await db.execute(sql`delete from credit_hold where user_id = ${u}`);
			await db.execute(sql`delete from credit_ledger where user_id = ${u}`);
			await db.execute(sql`delete from user_credit where user_id = ${u}`);
			await db.execute(sql`delete from rate_limit where key like ${`%${u}%`}`);
		}
		await pool.end();
		keys.stop();
	});

	test("refuses without a token, with bad bodies, and when switched off", async () => {
		const [a] = users;
		expect((await call(null, { item: "pack" })).status).toBe(401);
		for (const body of [
			{},
			{ item: "Pack" },
			{ item: "gold" },
			{ item: 1 },
			[],
		])
			expect((await call(a, body)).status).toBe(400);
		expect((await call(a, null, "not json")).status).toBe(400);
		process.env.K4_TEST_PAYMENTS = "0";
		expect((await buy(a, "pack")).status).toBe(404);
		process.env.K4_TEST_PAYMENTS = "1";
		// Nothing above wrote credits (the user has no row at all yet).
		expect(await row(a)).toBeUndefined();
		expect(await ledger(a)).toHaveLength(0);
	});

	test("a pack on a brand-new user makes the row and adds to extra only", async () => {
		const [a] = users;
		expect((await buy(a, "pack")).status).toBe(200);
		const r = await row(a);
		expect([r.plan, Number(r.monthly), Number(r.extra)]).toEqual([
			"basic",
			1000,
			10_000,
		]);
		expect(await ledger(a)).toEqual([
			{ reason: "pack", delta: 10_000, note: "Credit pack (test)" },
		]);
	});

	test("parallel packs each count exactly once", async () => {
		const [, b] = users;
		const res = await Promise.all(
			Array.from({ length: 12 }, () => buy(b, "pack")),
		);
		const ok = res.filter((r) => r.status === 200).length;
		expect(ok).toBe(12);
		expect(Number((await row(b)).extra)).toBe(ok * 10_000);
		expect((await ledger(b)).length).toBe(ok);
	});

	test("upgrade, downgrade and re-buy the same plan reset monthly; extra and holds untouched", async () => {
		const [, , c] = users;
		await credits(db, c);
		await buy(c, "pack");
		// Running work holds 50 credits while the plan changes.
		expect(await reserve(db, c, "turn-1", "turn-1:0", 50)).toBe(50);
		await db.execute(
			sql`update user_credit set monthly = 3 where user_id = ${c}`,
		);
		expect((await buy(c, "standard")).status).toBe(200);
		let r = await row(c);
		expect([
			r.plan,
			Number(r.monthly),
			Number(r.extra),
			Number(r.held),
		]).toEqual(["standard", 25_000, 10_000, 50]);
		const end = new Date(r.period_end).getTime();
		expect(end - Date.now()).toBeGreaterThan(27 * 86_400_000);
		// The turn finishes after the switch: it pays from the new plan's credits.
		await settle(db, c, "turn-1", "chat:turn-1", 40, "chat");
		r = await row(c);
		expect([Number(r.monthly), Number(r.held)]).toEqual([24_960, 0]);
		expect((await buy(c, "premium")).status).toBe(200);
		expect((await buy(c, "premium")).status).toBe(200);
		expect((await buy(c, "basic")).status).toBe(200);
		r = await row(c);
		expect([r.plan, Number(r.monthly), Number(r.extra)]).toEqual([
			"basic",
			1000,
			10_000,
		]);
		expect((await ledger(c)).map((l) => `${l.reason}:${l.delta}`)).toEqual([
			"pack:10000",
			"plan:25000",
			"chat:-40",
			"plan:70000",
			"plan:70000",
			"plan:1000",
		]);
	});

	test("a pack pays back a negative extra balance first", async () => {
		const [, , , d] = users;
		await credits(db, d);
		await db.execute(
			sql`update user_credit set monthly = 0, extra = -15 where user_id = ${d}`,
		);
		await buy(d, "pack");
		expect(Number((await row(d)).extra)).toBe(9_985);
	});

	test("the plan's grant survives the monthly refill", async () => {
		const [, , , d] = users;
		await buy(d, "standard");
		await db.execute(
			sql`update user_credit set monthly = 7, period_end = now() - interval '1 minute' where user_id = ${d}`,
		);
		const c = await credits(db, d);
		expect([c.plan, c.monthly]).toEqual(["standard", 25_000]);
	});

	test("usage tags purchases by reason and keeps users apart", async () => {
		const [a, , c] = users;
		const ua = await usage(a);
		expect(ua.purchases.map((p: { reason: string }) => p.reason)).toEqual([
			"pack",
		]);
		expect(ua.plan).toBe("basic");
		const uc = await usage(c);
		expect(
			new Set(uc.purchases.map((p: { reason: string }) => p.reason)),
		).toEqual(new Set(["pack", "plan"]));
		// Spending (chat:-40) stays out of the purchase list.
		expect(uc.purchases.every((p: { delta: number }) => p.delta > 0)).toBe(
			true,
		);
	});

	test("the write limit stops a burst, and only accepted calls add credits", async () => {
		const [a] = users;
		const before = Number((await row(a)).extra);
		const res = await Promise.all(
			Array.from({ length: 70 }, () => buy(a, "pack")),
		);
		const ok = res.filter((r) => r.status === 200).length;
		expect(res.some((r) => r.status === 429)).toBe(true);
		expect(Number((await row(a)).extra) - before).toBe(ok * 10_000);
	});
});

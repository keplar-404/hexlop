import { testAuth } from "./auth";

// Setup shared by the payments test files.
export async function paymentsSetup() {
	const dbUrl = process.env.TEST_DATABASE_URL;

	const { keys, issuer, tokenFor } = await testAuth();

	const users = Array.from(
		{ length: 4 },
		() => `zz-pay-${crypto.randomUUID()}`,
	);

	process.env.DATABASE_URL = dbUrl;
	process.env.NEON_AUTH_JWKS_URL = `${issuer}/jwks`;
	process.env.HEXLOP_TEST_PAYMENTS = "1";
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
	const usage = async (u: string, path = "") =>
		(
			await server.fetch(
				new Request(`http://api.test/api/me/usage${path}`, {
					headers: { authorization: `Bearer ${await tokenFor(u)}` },
				}),
			)
		).json();

	const cleanup = async () => {
		for (const u of users) {
			await db.execute(sql`delete from credit_hold where user_id = ${u}`);
			await db.execute(sql`delete from credit_ledger where user_id = ${u}`);
			await db.execute(sql`delete from user_credit where user_id = ${u}`);
			await db.execute(sql`delete from rate_limit where key like ${`%${u}%`}`);
		}
		await pool.end();
		keys.stop();
	};

	return {
		cleanup,
		server,
		db,
		pool,
		credits,
		reserve,
		settle,
		sql,
		dbUrl,
		keys,
		issuer,
		tokenFor,
		users,
		call,
		buy,
		row,
		ledger,
		usage,
	};
}

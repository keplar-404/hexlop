import { testAuth } from "./auth";

// Setup shared by the routes test files.
export async function routesSetup() {
	const dbUrl = process.env.TEST_DATABASE_URL;

	const { keys, issuer, tokenFor } = await testAuth();

	const users = [crypto.randomUUID(), crypto.randomUUID()];

	process.env.DATABASE_URL = dbUrl;
	process.env.NEON_AUTH_JWKS_URL = `${issuer}/jwks`;
	const { default: server } = await import("../src/index");
	const { db, pool } = await import("../src/db");
	const { overLimit } = await import("@repo/shared/rate-limit");
	const { agentMemory, chat, rateLimit } = await import("@repo/shared/schema");
	const { userProviderKey } = await import("@repo/shared/schema-user");
	process.env.PROVIDER_KEY_SECRET ??= Buffer.alloc(32, 1).toString("base64");
	const { inArray, like } = await import("drizzle-orm");

	const as = async (user: string, path: string, init: RequestInit = {}) =>
		server.fetch(
			new Request(`http://api.test${path}`, {
				...init,
				headers: {
					"content-type": "application/json",
					authorization: `Bearer ${await tokenFor(user)}`,
				},
			}),
		);

	const cleanup = async () => {
		await db.delete(chat).where(inArray(chat.userId, users));
		await db.delete(agentMemory).where(inArray(agentMemory.userId, users));
		await db
			.delete(userProviderKey)
			.where(inArray(userProviderKey.userId, users));
		for (const u of users)
			await db.delete(rateLimit).where(like(rateLimit.key, `%${u}%`));
		await pool.end();
		keys.stop();
	};

	return {
		cleanup,
		server,
		db,
		pool,
		overLimit,
		agentMemory,
		chat,
		rateLimit,
		userProviderKey,
		inArray,
		like,
		dbUrl,
		keys,
		issuer,
		users,
		tokenFor,
		as,
	};
}

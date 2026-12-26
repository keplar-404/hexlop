// Skipped unless TEST_DATABASE_URL; use a throwaway Neon branch, never production.
import { afterAll, describe, expect, test } from "bun:test";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"linked messengers (TEST_DATABASE_URL)",
	async () => {
		process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
		const { db, pool } = await import("../src/db");
		const m = await import("@repo/shared/messengers");
		const { inArray, sql } = await import("drizzle-orm");
		const { appCache } = await import("@repo/shared/schema");
		const run = crypto.randomUUID();
		const [ann, bob] = [`test-ann-${run}`, `test-bob-${run}`];
		const owner = { userId: ann, email: "an•••@x.com", timezone: "UTC" };
		afterAll(async () => {
			await db
				.delete(m.messengerLink)
				.where(inArray(m.messengerLink.userId, [ann, bob]));
			await db
				.delete(appCache)
				.where(sql`${appCache.data}->>'userId' = ${ann}`);
			await pool.end();
		});

		test("a link code works once, and not after 10 minutes", async () => {
			const code = await m.newLinkCode(db, owner);
			expect(await m.takeLinkCode(db, "guess")).toBeNull();
			expect((await m.takeLinkCode(db, code))?.userId).toBe(ann);
			expect(await m.takeLinkCode(db, code)).toBeNull();
			const late = await m.newLinkCode(db, owner);
			await db
				.update(appCache)
				.set({ updatedAt: sql`now() - interval '11 minutes'` })
				.where(sql`${appCache.data}->>'userId' = ${ann}`);
			expect(await m.takeLinkCode(db, late)).toBeNull();
		});

		test("a phone belongs to one user, and a user to one phone", async () => {
			const link = (userId: string, externalId: string) =>
				m.saveLink(db, {
					provider: "telegram",
					externalId,
					userId,
					name: "T",
					timezone: "UTC",
				});
			await link(ann, `1-${run}`);
			await link(ann, `2-${run}`);
			expect(await m.linkOf(db, "telegram", `1-${run}`)).toBeUndefined();
			await link(bob, `2-${run}`);
			expect(await m.linksOfUser(db, ann)).toEqual([]);
			await m.unlink(db, "telegram", ann);
			expect((await m.linkOf(db, "telegram", `2-${run}`))?.userId).toBe(bob);
		});
	},
);

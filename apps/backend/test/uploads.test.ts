// Skipped unless TEST_DATABASE_URL; use a throwaway Neon branch, never production.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { routesSetup } from "./routes-setup";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"uploads (TEST_DATABASE_URL)",
	async () => {
		// Links are only signed here, never used.
		process.env.R2_ACCOUNT_ID = "test";
		process.env.R2_ACCESS_KEY_ID = "test";
		process.env.R2_SECRET_ACCESS_KEY = "test";
		process.env.R2_BUCKET = "test";
		const { cleanup, db, users, as, chat } = await routesSetup();
		const [ann, bob] = users;
		const chatId = crypto.randomUUID();
		// In beforeAll, because this body runs even when the tests are skipped.
		beforeAll(async () => {
			await db.insert(chat).values({ id: chatId, userId: ann, title: "t" });
		});
		afterAll(cleanup);
		const upload = (user: string, body: object = {}) =>
			as(user, "/api/files/upload", {
				method: "POST",
				body: JSON.stringify({
					chatId,
					name: "a.pdf",
					type: "application/pdf",
					size: 1000,
					...body,
				}),
			});

		test("too big, a program or someone else's chat is refused", async () => {
			expect((await upload(ann, { size: 101 * 1024 ** 2 })).status).toBe(400);
			expect((await upload(ann, { name: "a.exe" })).status).toBe(415);
			expect((await upload(bob)).status).toBe(404);
		});

		test("20 files at a time, each marked as the user's upload", async () => {
			const all = await Promise.all(
				Array.from({ length: 25 }, () => upload(ann)),
			);
			const ok = all.filter((r) => r.status === 200);
			expect(ok).toHaveLength(20);
			expect(all.filter((r) => r.status === 429)).toHaveLength(5);
			const { key } = (await ok[0].json()) as { key: string };
			expect(key).toContain(`/c/${chatId}/up-`);
		});
	},
);

// Skipped unless TEST_DATABASE_URL; use a throwaway Neon branch, never production.
import { afterAll, describe, expect, test } from "bun:test";
import { routesSetup } from "./routes-setup";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"the business page (TEST_DATABASE_URL)",
	async () => {
		const { cleanup, users, as } = await routesSetup();
		afterAll(cleanup);

		test("the business page is per user, and memory and it leave each other alone", async () => {
			const [me, other] = users;
			const read = async (user: string, page: string) =>
				(await (await as(user, `/api/me/${page}`)).json()).content;
			const put = (page: string, content: string) =>
				as(me, `/api/me/${page}`, {
					method: "PUT",
					body: JSON.stringify({ content }),
				});
			await put("memory", "likes tea");
			await put("business", "Ana's Bakery\n\nBread: 4 EUR\n");
			expect(await read(me, "business")).toBe("Ana's Bakery\n\nBread: 4 EUR");
			expect(await read(me, "memory")).toBe("likes tea");
			await put("memory", "likes coffee");
			expect(await read(me, "business")).toBe("Ana's Bakery\n\nBread: 4 EUR");
			expect(await read(other, "business")).toBe("");
		});
	},
);

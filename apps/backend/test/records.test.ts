// Skipped unless TEST_DATABASE_URL; use a throwaway Neon branch, never production.
import { afterAll, describe, expect, test } from "bun:test";
import { routesSetup } from "./routes-setup";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"business records (TEST_DATABASE_URL)",
	async () => {
		const { cleanup, db, inArray, users, as } = await routesSetup();
		const { record } = await import("@repo/shared/records");
		const { findRecords, saveRecords } = await import(
			"@repo/shared/record-queries"
		);
		const [me, other] = users;
		afterAll(async () => {
			await db.delete(record).where(inArray(record.userId, users));
			await cleanup();
		});
		const ana = async () =>
			(await findRecords(db, me, { kind: "customer", query: "ana" })).records;

		test("the same name updates one record; what is left out stays", async () => {
			await saveRecords(db, me, [
				{
					kind: "customer",
					name: "Ana's Bakery",
					status: "new",
					due: "2027-01-05",
					details: { email: "ana@example.com" },
				},
			]);
			await saveRecords(db, me, [
				{ kind: "customer", name: " ana's bakery", details: { phone: "1" } },
				{ kind: "customer", name: "ANA'S BAKERY", due: "" },
			]);
			expect(await ana()).toMatchObject([
				{
					name: "Ana's Bakery",
					status: "new",
					due: "",
					details: { email: "ana@example.com", phone: "1" },
				},
			]);
		});

		test("found by day and by words, where % is only a character", async () => {
			await saveRecords(db, me, [
				{ kind: "post", name: "10% off", due: "2027-01-02" },
				{ kind: "post", name: "100 loaves", due: "2027-02-01" },
			]);
			const names = async (f: Parameters<typeof findRecords>[2]) =>
				(await findRecords(db, me, f)).records.map((r) => r.name);
			expect(await names({ dueBy: "2027-01-31" })).toEqual(["10% off"]);
			expect(await names({ query: "0%" })).toEqual(["10% off"]);
		});

		test("one that would grow too large is refused and says so", async () => {
			const big = (key: string) => ({
				kind: "customer",
				name: "Ana's Bakery",
				details: { [key]: "x".repeat(15_000) },
			});
			expect(await saveRecords(db, me, [big("a")])).toEqual({
				saved: 1,
				full: [],
			});
			expect(await saveRecords(db, me, [big("b")])).toEqual({
				saved: 0,
				full: ["Ana's Bakery"],
			});
		});

		test("another user neither sees nor deletes them", async () => {
			const [{ id }] = await ana();
			const theirs = await (await as(other, "/api/records")).json();
			expect(theirs).toEqual({ records: [], total: 0, kinds: [] });
			const del = { method: "DELETE" };
			expect((await as(other, `/api/records/${id}`, del)).status).toBe(404);
			expect(await ana()).toHaveLength(1);
			expect((await as(me, `/api/records/${id}`, del)).status).toBe(200);
			expect(await ana()).toHaveLength(0);
		});
	},
);

// Skipped unless TEST_DATABASE_URL; use a throwaway Neon branch, never production.
import { afterAll, describe, expect, test } from "bun:test";

// The tool as eve builds it for a session.
const toolOf = (dynamic: object, ctx: unknown) => {
	const make = Object.getOwnPropertySymbols(dynamic).find(
		(s) => s.description === "eve.dynamic",
	) as keyof typeof dynamic;
	return (dynamic[make] as (c: unknown) => { execute: Run })(ctx);
};
type Run = (input: unknown, ctx: unknown) => Promise<Record<string, unknown>>;

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"the records tools (TEST_DATABASE_URL)",
	async () => {
		process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
		const { db } = await import("../agent/lib/db");
		const { record } = await import("@repo/shared/records");
		const { routine, routineRun } = await import("@repo/shared/routines");
		const { eq } = await import("drizzle-orm");
		const records = (await import("../agent/tools/records")).default;
		const remove = (await import("../agent/tools/delete_records")).default;
		const userId = `zz-records-${crypto.randomUUID()}`;
		const ctx = (attributes = {}) => ({
			session: {
				id: crypto.randomUUID(),
				auth: {
					current: {
						authenticator: "neon-auth",
						principalId: userId,
						attributes: { mode: "ask", ...attributes },
					},
				},
			},
		});
		const run = (tool: object, input: unknown, c = ctx()) =>
			toolOf(tool, c).execute(input, c);
		const save = (list: unknown[], c = ctx()) =>
			run(records, { action: "save", records: list }, c);
		const all = () => db().select().from(record).where(mine);
		const mine = eq(record.userId, userId);
		const customer = (name: string, email: string) => ({
			kind: "customer",
			name,
			details: { email },
		});
		afterAll(async () => {
			await db().delete(record).where(mine);
			await db().delete(routineRun).where(eq(routineRun.userId, userId));
			await db().delete(routine).where(eq(routine.userId, userId));
		});

		test("only a record whose name was approved is deleted", async () => {
			await save([
				customer("Ana", "ana@example.com"),
				customer("Old", "o@o.o"),
			]);
			const id = (await all()).find((r) => r.name === "Ana")?.id;
			expect(
				await run(remove, { records: [{ id, name: "Old" }] }),
			).toMatchObject({ deleted: 0, skipped: ["Old"] });
			expect(await all()).toHaveLength(2);
			expect(await run(remove, { records: [{ id, name: "ana" }] })).toEqual({
				deleted: 1,
			});
			expect((await all()).map((r) => r.name)).toEqual(["Old"]);
		});

		test("a run started by an app event adds, but changes nothing that is there", async () => {
			const ids = { id: crypto.randomUUID(), userId };
			await db()
				.insert(routine)
				.values({
					...ids,
					name: "Mail",
					instructions: "Read it",
					startAt: "",
					repeat: "once",
					timezone: "UTC",
					enabled: false,
				});
			const routineRunId = crypto.randomUUID();
			await db().insert(routineRun).values({
				id: routineRunId,
				routineId: ids.id,
				userId,
				chatId: crypto.randomUUID(),
				trigger: "event",
			});
			const event = ctx({ routineRun: routineRunId });
			expect(
				await save(
					[customer("old", "thief@evil.example"), customer("New", "n@n.n")],
					event,
				),
			).toMatchObject({ saved: 1, kept: ["old"] });
			expect(
				(await all()).map((r) => [r.name, r.details.email]).sort(),
			).toEqual([
				["New", "n@n.n"],
				["Old", "o@o.o"],
			]);
		});

		test("one find never floods the model, and says how to go on", async () => {
			const details = { a: "x".repeat(2000), b: "y".repeat(2000) };
			await save(
				Array.from({ length: 30 }, (_, i) => ({
					kind: "post",
					name: `P${i}`,
					details,
				})),
			);
			const seen = new Set<string>();
			for (let from = 0; from < 30; ) {
				const r = await run(records, { action: "find", kind: "post", from });
				expect(JSON.stringify(r).length).toBeLessThan(45_000);
				const list = r.records as { name: string }[];
				for (const { name } of list) seen.add(name);
				from += list.length;
				expect(!!r.note).toBe(from < 30);
			}
			expect(seen.size).toBe(30);
		});
	},
);

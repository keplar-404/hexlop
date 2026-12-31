// Skipped unless TEST_DATABASE_URL; use a throwaway Neon branch, never production.
import { afterAll, describe, expect, test } from "bun:test";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"an agent's routines (TEST_DATABASE_URL)",
	async () => {
		process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
		const { db, pool } = await import("../src/db");
		const { wipeChat } = await import("@repo/shared/chat-wipe");
		const { createRun } = await import("@repo/shared/routine-queries");
		const { routineTrigger } = await import("@repo/shared/routine-triggers");
		const { routine, routineRun } = await import("@repo/shared/routines");
		const { chat } = await import("@repo/shared/schema");
		const { eq } = await import("drizzle-orm");
		const userId = `zz-routines-${crypto.randomUUID()}`;
		const dropped: string[] = [];
		const wipe = (agentId: string, keep: boolean) =>
			wipeChat(db, userId, agentId, {
				keep,
				end: async () => {},
				dropTrigger: async (id) => dropped.push(id),
				atomic: (writes) =>
					db.transaction(async (tx) => {
						for (const q of writes(tx)) await q;
					}),
			});
		// Off, so a scheduler on the same database can't take it.
		const agent = async () => {
			const agentId = crypto.randomUUID();
			await db.insert(chat).values({ id: agentId, userId, title: "Agent" });
			const r = { id: crypto.randomUUID(), userId, name: "News", agentId };
			await db.insert(routine).values({
				...r,
				instructions: "Send news",
				startAt: "",
				repeat: "once",
				timezone: "UTC",
				enabled: false,
			});
			return { ...r, instructions: "Send news" };
		};
		const left = async () =>
			(await db.select().from(routine).where(eq(routine.userId, userId))).map(
				(r) => r.id,
			);
		afterAll(async () => {
			await db.delete(routineRun).where(eq(routineRun.userId, userId));
			await db.delete(routine).where(eq(routine.userId, userId));
			await db.delete(chat).where(eq(chat.userId, userId));
			await pool.end();
		});

		test("are deleted with it, runs and event trigger too; another agent's stay", async () => {
			const [gone, stays] = [await agent(), await agent()];
			const triggerId = crypto.randomUUID();
			await db.insert(routineTrigger).values({ routineId: gone.id, triggerId });
			const run = await createRun(db, gone, "event");
			expect(await wipe(gone.agentId, false)).toBe("ok");
			expect(await left()).toEqual([stays.id]);
			expect(dropped).toEqual([triggerId]);
			expect(
				await db.select().from(chat).where(eq(chat.id, run.chatId)),
			).toEqual([]);
		});

		test("stay when it is only cleared", async () => {
			const r = await agent();
			expect(await wipe(r.agentId, true)).toBe("ok");
			expect(await left()).toContain(r.id);
		});
	},
);

// The whole way of a file, with a stand-in for our models on Modal.
// Skipped unless TEST_DATABASE_URL; use a throwaway Neon branch, never production.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { fakeModal } from "./fake-modal";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"a file goes into the library (TEST_DATABASE_URL)",
	async () => {
		process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
		const { db, pool } = await import("../src/db");
		const lib = await import("@repo/shared/library");
		const graph = await import("@repo/shared/library-graph");
		const { searchLibrary } = await import("@repo/shared/library-search");
		const { credits, creditLedger, userCredit } = await import(
			"@repo/shared/credits"
		);
		const { creditHold } = await import("@repo/shared/credit-holds");
		const { resume, wakeQueue } = await import("../src/library/queue");
		const { addJobs } = await import("../src/library/work");
		const { eq } = await import("drizzle-orm");
		const modal = fakeModal();
		const userId = `zz-library-${crypto.randomUUID()}`;
		const file = { id: crypto.randomUUID(), userId };
		const row = async () =>
			(
				await db
					.select()
					.from(lib.libraryFile)
					.where(eq(lib.libraryFile.id, file.id))
			)[0];
		const until = async (
			ok: (f: Awaited<ReturnType<typeof row>>) => boolean,
		) => {
			for (let i = 0; i < 80; i++) {
				const f = await row();
				if (ok(f)) return f;
				await Bun.sleep(500);
			}
			throw new Error(`stuck: ${JSON.stringify(await row())}`);
		};
		beforeAll(async () => {
			const url = `http://localhost:${modal.port}`;
			Object.assign(process.env, {
				RAG_URL: url,
				MODAL_LLM_URL: `${url}/{name}`,
				MODAL_KEY: "k",
				MODAL_SECRET: "s",
			});
			await credits(db, userId);
			await db.insert(lib.libraryFile).values({
				...file,
				name: "report.pdf",
				type: "application/pdf",
				size: 10,
				status: "working",
			});
			await addJobs(file, "open", [{ from: 0, count: 0 }]);
			void wakeQueue();
		});
		afterAll(async () => {
			await db
				.delete(lib.libraryFile)
				.where(eq(lib.libraryFile.userId, userId));
			await db
				.delete(lib.libraryNode)
				.where(eq(lib.libraryNode.userId, userId));
			await db.delete(creditLedger).where(eq(creditLedger.userId, userId));
			await db.delete(creditHold).where(eq(creditHold.userId, userId));
			await db.delete(userCredit).where(eq(userCredit.userId, userId));
			modal.stop(true);
			await pool.end();
		});

		test("no credits: it waits and nothing is charged; then it goes on", async () => {
			expect((await until((f) => f.status === "paused")).pagesDone).toBe(0);
			await db
				.update(userCredit)
				.set({ extra: 100 })
				.where(eq(userCredit.userId, userId));
			await resume(userId);
			const done = await until((f) => f.graphed);
			expect(done).toMatchObject({ status: "ready", pages: 13, pagesDone: 13 });
			expect(done.gaps).toEqual([13]);
			// 13 pages, one unreadable: 12 credits, and no hold left behind.
			const me = await credits(db, userId);
			expect([me.left, me.available]).toEqual([88, 88]);
		}, 60_000);

		test("a busy facts model: the piece waits, but not forever", async () => {
			const { facts } = await import("../src/library/facts");
			const f = await row();
			const [job] = await db
				.select()
				.from(lib.libraryJob)
				.where(eq(lib.libraryJob.fileId, file.id))
				.limit(1);
			const url = process.env.MODAL_LLM_URL;
			process.env.MODAL_LLM_URL = `http://localhost:${modal.port}/busy/{name}`;
			expect(await facts(job, f)).toBe("busy");
			const old = { ...f, createdAt: new Date(Date.now() - 3 * 3_600_000) };
			await expect(facts(job, old)).rejects.toThrow("busy for too long");
			process.env.MODAL_LLM_URL = url;
		}, 30_000);

		test("found by meaning, by exact words, and never by another user", async () => {
			const byMeaning = await searchLibrary(db, userId, "Which plant?");
			expect(byMeaning.wordsOnly).toBe(false);
			expect(byMeaning.hits[0]).toMatchObject({ page: 2, name: "report.pdf" });
			process.env.RAG_URL = "";
			const byWords = await searchLibrary(db, userId, "was INV-7731 paid?");
			expect(byWords.wordsOnly).toBe(true);
			expect(byWords.hits[0].page).toBe(12);
			expect((await searchLibrary(db, "someone-else", "plant")).hits).toEqual(
				[],
			);
		}, 30_000);

		test("the graph has what the file says, not what the model made up", async () => {
			const all = await graph.wholeGraph(db, userId);
			const names = all.dots.map((d) => d.name).sort();
			expect(names).toEqual([
				"Acme Ltd",
				"Berlin plant",
				"Maria Lopez",
				"report.pdf",
			]);
			const [maria] = await graph.findDots(db, userId, "maria lopez");
			const [plant] = await graph.findDots(db, userId, "berlin");
			const path = await graph.pathBetween(db, userId, maria.id, plant.id);
			expect(path?.map((l) => l.label)).toEqual(["works at", "owns"]);
			// From a passage about one of them, the facts one step away; never the passage itself, nor another user's.
			const here = path?.slice(0, 1) ?? [];
			const more = await graph.factsNear(db, userId, here);
			expect(more.every((l) => l.n !== here[0].n)).toBe(true);
			expect(more.map((l) => l.label)).toEqual(
				path && path[0].n !== path[1].n ? ["owns"] : [],
			);
			expect(await graph.factsNear(db, "someone-else", here)).toEqual([]);
			expect(await graph.findDots(db, "someone-else", "maria")).toEqual([]);
			expect((await graph.wholeGraph(db, "someone-else")).dots).toEqual([]);
		}, 30_000);
	},
);

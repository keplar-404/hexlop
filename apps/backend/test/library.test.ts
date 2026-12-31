// The whole way of a file, with stand-ins for the file-opener and OpenRouter.
// Skipped unless TEST_DATABASE_URL; use a throwaway Neon branch, never production.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { libraryUser } from "./library-user";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"a file goes into the library (TEST_DATABASE_URL)",
	async () => {
		const { db, router, userId, add, done, clean } = await libraryUser();
		const lib = await import("@repo/shared/library");
		const graph = await import("@repo/shared/library-graph");
		const { searchLibrary } = await import("@repo/shared/library-search");
		const { credits, creditLedger } = await import("@repo/shared/credits");
		const { runStep } = await import("../src/library/steps");
		const { asc, eq } = await import("drizzle-orm");
		let file = { id: "", userId };
		beforeAll(async () => {
			await credits(db, userId);
			file = await add("report.pdf", "application/pdf");
		});
		afterAll(clean);

		test("reading a file is free, also with no credits at all", async () => {
			const read = await done(file.id);
			expect(read).toMatchObject({ status: "ready", pages: 13, pagesDone: 13 });
			expect(read.gaps).toEqual([13]);
			const me = await credits(db, userId);
			expect(me.left).toBe(0);
			const paid = await db
				.select()
				.from(creditLedger)
				.where(eq(creditLedger.userId, userId));
			expect(paid).toEqual([]);
		}, 60_000);

		test("a scan inside a Word file is read, in its place", async () => {
			const { id } = await add("lease.docx", "application/octet-stream");
			expect(await done(id)).toMatchObject({ pages: 3, pagesDone: 3 });
			const got = await db
				.select()
				.from(lib.libraryPassage)
				.where(eq(lib.libraryPassage.fileId, id))
				.orderBy(asc(lib.libraryPassage.n));
			expect([...new Set(got.map((p) => p.page))]).toEqual([1, 2, 3]);
			expect(got.map((p) => p.text).join()).toContain("Berlin plant");
			await db.delete(lib.libraryFile).where(eq(lib.libraryFile.id, id));
		}, 30_000);

		test("a busy model: the piece waits, but not forever", async () => {
			const [{ id }] = await db
				.select()
				.from(lib.libraryJob)
				.where(eq(lib.libraryJob.id, `${file.id}:facts:0`));
			const job = { id, fileId: file.id, userId, step: "facts" as const };
			const piece = { ...job, from: 0, count: 6, tries: 0 };
			router.down = 429;
			expect(await runStep(piece)).toBe(60);
			router.down = 400;
			await expect(runStep(piece)).rejects.toThrow("400");
			router.down = 429;
			const old = new Date(Date.now() - 3 * 3_600_000);
			await db
				.update(lib.libraryFile)
				.set({ createdAt: old })
				.where(eq(lib.libraryFile.id, file.id));
			await expect(runStep(piece)).rejects.toThrow("429");
			router.down = 0;
		}, 30_000);

		test("found by meaning, by exact words, and never by another user", async () => {
			const byMeaning = await searchLibrary(db, userId, "Which plant?");
			expect(byMeaning.wordsOnly).toBe(false);
			expect(byMeaning.hits[0]).toMatchObject({ page: 2, name: "report.pdf" });
			router.down = 503;
			const byWords = await searchLibrary(db, userId, "was INV-7731 paid?");
			router.down = 0;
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

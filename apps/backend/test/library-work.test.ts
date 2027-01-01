// Skipped unless TEST_DATABASE_URL; use a throwaway Neon branch, never production.
import { afterAll, describe, expect, test } from "bun:test";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"the end of a library step (TEST_DATABASE_URL)",
	async () => {
		process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
		const { db, pool } = await import("../src/db");
		const { libraryFile, libraryJob } = await import("@repo/shared/library");
		const { addJobs, markDone, setFile, stepOver } = await import(
			"../src/library/work"
		);
		const { eq } = await import("drizzle-orm");
		const userId = `zz-library-${crypto.randomUUID()}`;
		// Its pieces are due in an hour, so no queue on the same database takes them.
		const add = async (pieces: number) => {
			const file = { id: crypto.randomUUID(), userId };
			await db.insert(libraryFile).values({
				...file,
				name: "a.pdf",
				type: "application/pdf",
				size: 1,
				status: "working",
			});
			await db.transaction(async (tx) => {
				await addJobs(
					file,
					"embed",
					Array.from({ length: pieces }, (_, from) => ({ from, count: 1 })),
					tx,
				);
				await tx
					.update(libraryJob)
					.set({ runAt: new Date(Date.now() + 3_600_000) })
					.where(eq(libraryJob.fileId, file.id));
			});
			return file.id;
		};
		const statusOf = async (id: string) => {
			const [f] = await db
				.select()
				.from(libraryFile)
				.where(eq(libraryFile.id, id));
			const jobs = await db
				.select()
				.from(libraryJob)
				.where(eq(libraryJob.fileId, id));
			return { file: f.status, jobs: jobs.map((j) => j.status) };
		};
		afterAll(async () => {
			await db.delete(libraryFile).where(eq(libraryFile.userId, userId));
			await pool.end();
		});

		test("a failure in what follows leaves the piece to do, so it is tried again", async () => {
			const id = await add(1);
			const job = { id: `${id}:embed:0`, fileId: id };
			await expect(
				markDone(job, async (tx) => {
					await setFile(id, { status: "ready" }, tx);
					throw new Error("the database went away");
				}),
			).rejects.toThrow("went away");
			expect(await statusOf(id)).toEqual({ file: "working", jobs: ["todo"] });
			await markDone(job, (tx) => setFile(id, { status: "ready" }, tx));
			expect(await statusOf(id)).toEqual({ file: "ready", jobs: ["done"] });
		});

		test("pieces that end at the same moment: exactly one is the last", async () => {
			const id = await add(8);
			let last = 0;
			await Promise.all(
				Array.from({ length: 8 }, (_, n) =>
					markDone({ id: `${id}:embed:${n}`, fileId: id }, async (tx) => {
						if (await stepOver(id, "embed", tx)) last++;
					}),
				),
			);
			expect(last).toBe(1);
		});
	},
);

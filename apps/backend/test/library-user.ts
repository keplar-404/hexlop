// A throwaway user with files on their way into the library, and stand-ins for the file-opener and OpenRouter.
import { fakeOpener, fakeOpenRouter } from "./fake-models";

export async function libraryUser() {
	process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
	const { db, pool } = await import("../src/db");
	const lib = await import("@repo/shared/library");
	const { creditLedger, userCredit } = await import("@repo/shared/credits");
	const { wakeQueue } = await import("../src/library/queue");
	const { addJobs } = await import("../src/library/work");
	const { eq } = await import("drizzle-orm");
	const opener = fakeOpener();
	const router = fakeOpenRouter();
	const userId = `zz-library-${crypto.randomUUID()}`;
	Object.assign(process.env, {
		OPENER_URL: `http://localhost:${opener.port}`,
		OPENER_TOKEN: "t",
	});

	return {
		db,
		router,
		userId,
		add: async (name: string, type: string) => {
			const file = { id: crypto.randomUUID(), userId };
			await db
				.insert(lib.libraryFile)
				.values({ ...file, name, type, size: 10, status: "working" });
			await addJobs(file, "open", [{ from: 0, count: 0 }]);
			void wakeQueue();
			return file;
		},
		/** The file once its graph is made, which is the last step. */
		done: async (id: string) => {
			for (let i = 0; i < 80; i++) {
				const [f] = await db
					.select()
					.from(lib.libraryFile)
					.where(eq(lib.libraryFile.id, id));
				if (f.graphed) return f;
				await Bun.sleep(500);
			}
			throw new Error(`stuck: ${id}`);
		},
		clean: async () => {
			await db
				.delete(lib.libraryFile)
				.where(eq(lib.libraryFile.userId, userId));
			await db
				.delete(lib.libraryNode)
				.where(eq(lib.libraryNode.userId, userId));
			await db.delete(creditLedger).where(eq(creditLedger.userId, userId));
			await db.delete(userCredit).where(eq(userCredit.userId, userId));
			router.stop();
			opener.stop(true);
			await pool.end();
		},
	};
}

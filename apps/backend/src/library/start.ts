// Checks files that just arrived in the storage and puts them in the queue.
import { libraryFile, libraryKey, libraryPrefix } from "@repo/shared/library";
import { deletePrefix, startOf } from "@repo/shared/r2";
import { storedFile } from "@repo/shared/stored-file";
import { and, eq, inArray, ne } from "drizzle-orm";
import { db } from "../db";
import { wakeQueue } from "./queue";
import { addJobs, type File, setFile } from "./work";

const drop = async (file: File) => {
	await deletePrefix(libraryPrefix(file.userId, file.id));
	await db.delete(libraryFile).where(eq(libraryFile.id, file.id));
};

async function startOne(file: File) {
	const key = libraryKey(file);
	const stored = await storedFile(key);
	if ("error" in stored) {
		await drop(file);
		return { id: file.id, error: stored.error };
	}
	const hash = (await startOf(key))?.etag ?? null;
	const [twin] = hash
		? await db
				.select({ name: libraryFile.name })
				.from(libraryFile)
				.where(
					and(
						eq(libraryFile.userId, file.userId),
						eq(libraryFile.hash, hash),
						ne(libraryFile.id, file.id),
						// A failed one may be tried again.
						inArray(libraryFile.status, [
							"working",
							"ready",
							"locked",
							"paused",
						]),
					),
				)
				.limit(1)
		: [];
	if (twin) {
		await drop(file);
		return { id: file.id, error: `Already here as "${twin.name}".` };
	}
	await setFile(file.id, { hash, status: "working" });
	await addJobs(file, "open", [{ from: 0, count: 0 }]);
	return { id: file.id };
}

export async function startFiles(files: File[]) {
	const out = await Promise.all(files.map(startOne));
	void wakeQueue();
	return out;
}

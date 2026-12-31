// Opens a locked file with the password the person just typed. It goes straight to the work and is never saved.
import { libraryJob } from "@repo/shared/library";
import { eq, sql } from "drizzle-orm";
import { db } from "../db";
import { wakeQueue } from "./queue";
import { open } from "./steps";
import { type File, setFile } from "./work";

export async function unlock(file: File, password: string) {
	const id = `${file.id}:open:0`;
	// Should this server stop in the middle, the queue tries without the password and asks for it again.
	await db
		.update(libraryJob)
		.set({ status: "todo", runAt: sql`now() + interval '15 minutes'` })
		.where(eq(libraryJob.id, id));
	await setFile(file.id, { status: "working", note: null });
	void open({ id, fileId: file.id }, file, password)
		.catch((e) => {
			console.error("library: unlock", file.id, (e as Error).message);
			const note = "Could not open it just now. Type the password again.";
			return setFile(file.id, { status: "locked", note });
		})
		.finally(() => void wakeQueue());
}

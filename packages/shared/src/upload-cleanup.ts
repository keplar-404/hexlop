import { deleteFiles, filePages } from "./r2";
import { uploadExpired } from "./upload-age";

// Deletes users' uploads past their age, a page at a time. One that fails is tried again the next day.
// ponytail: reads the whole file list daily (one R2 call per 1,000 files); at tens of millions, use an
// R2 lifecycle rule on a prefix of their own.
export async function deleteOldUploads(prefix = "u/") {
	let deleted = 0;
	for await (const page of filePages(prefix)) {
		const old = page.map((f) => f.key).filter((key) => uploadExpired(key));
		deleted += (await deleteFiles(old)).deleted.length;
	}
	return deleted;
}

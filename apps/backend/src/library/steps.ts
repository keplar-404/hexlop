// What each step does: open the file, read its pages, cut them into passages, embed those, find facts.
import { drawPages, OpenerFull, openFile } from "@repo/shared/file-opener";
import { libraryFile, libraryKey, libraryPrefix } from "@repo/shared/library";
import { OpenRouterError } from "@repo/shared/openrouter";
import { presignDownload, presignUpload } from "@repo/shared/r2-sign";
import { eq } from "drizzle-orm";
import { db } from "../db";
import { facts } from "./facts";
import { afterRead, fail, toIndex } from "./finish";
import { embed, index } from "./passages";
import { readPage } from "./read-page";
import {
	addJobs,
	type File,
	type Job,
	markDone,
	type Step,
	saveResult,
	setFile,
} from "./work";

const HOUR = 60 * 60;
// Pictures of pages are held in memory while they are read: few at a time.
// ponytail: the opener downloads the whole file for each part; keep it there for a while if 100 MB files get common.
const PAGES_AT_ONCE = 5;
// A model that is busy or down is asked again for this long.
const BUSY_MS = 2 * HOUR * 1000;

const REFUSED = {
	unreadable: "This file is damaged, or it is a kind we can't read.",
	"too-big": "This file is too big to read. Split it and add the parts.",
	"office-password":
		"We can't open Office files with a password. Remove it in Word, Excel or PowerPoint and add the file again.",
};

const parts = (pages: number) =>
	Array.from({ length: Math.ceil(pages / PAGES_AT_ONCE) }, (_, i) => ({
		from: i * PAGES_AT_ONCE + 1,
		count: Math.min(PAGES_AT_ONCE, pages - i * PAGES_AT_ONCE),
	}));

/** `password`: only from the person, right now; it is never saved. */
export async function open(
	job: Pick<Job, "id" | "fileId">,
	file: File,
	password?: string,
) {
	const viewKey = `${libraryPrefix(file.userId, file.id)}view.pdf`;
	const [url, put] = await Promise.all([
		presignDownload(libraryKey(file), file.name, HOUR),
		presignUpload(viewKey, { name: "view.pdf", type: "application/pdf" }, HOUR),
	]);
	const r = await openFile({ url, put, name: file.name, password });
	if ("error" in r) {
		const { error } = r;
		return markDone(job, (tx) =>
			error !== "password"
				? fail(job.fileId, REFUSED[error], tx)
				: setFile(
						job.fileId,
						{ status: "locked", note: "This file needs its password." },
						tx,
					),
		);
	}
	if ("blocks" in r) {
		// The text first, and done last: should this server stop in between, all of it is done again.
		await saveResult(job, r.blocks);
		const pages = [...r.blocks.map((b) => b.page), ...r.pictures].reduce(
			(a, b) => Math.max(a, b),
			1,
		);
		await setFile(job.fileId, {
			pages,
			pagesDone: Math.max(0, pages - r.pictures.length),
		});
		// A scan pasted into a Word file holds words too.
		if (r.pictures.length)
			await addJobs(file, "read", parts(r.pictures.length));
		else await toIndex(file);
		await markDone(job);
		return;
	}
	await setFile(job.fileId, {
		pages: r.pages,
		viewKey: r.converted ? viewKey : null,
	});
	await addJobs(file, "read", parts(r.pages));
	await markDone(job);
}

const read: Step = async (job, file) => {
	const key = file.viewKey ?? libraryKey(file);
	const url = await presignDownload(key, "file", HOUR);
	const pages = await drawPages({ url, start: job.from, count: job.count });
	const read = await Promise.all(pages.map(readPage));
	const gaps = read.flatMap((blocks, i) => (blocks ? [] : [pages[i].page]));
	const blocks = read.flatMap((b) => b ?? []);
	await afterRead(job, file, blocks, gaps);
};

const STEPS: Record<Job["step"], Step> = { open, read, index, embed, facts };

/** Seconds until this piece should be asked for again; nothing when it is done. */
export async function runStep(job: Job): Promise<number | undefined> {
	const [file] = await db
		.select()
		.from(libraryFile)
		.where(eq(libraryFile.id, job.fileId));
	if (!file) return;
	try {
		await STEPS[job.step](job, file);
	} catch (e) {
		// Not the file's fault, so neither is a failed try. A long line in front of us is fine; a model
		// that stays down is not.
		// Opening asks again sooner than reading, so the pages of a big file don't keep a new one waiting.
		if (e instanceof OpenerFull) return job.step === "open" ? 1 : 5;
		const young = Date.now() - file.createdAt.getTime() < BUSY_MS;
		if (young && e instanceof OpenRouterError && e.passing) return 60;
		throw e;
	}
}

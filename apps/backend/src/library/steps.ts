// What each step does: open the file, read its pages, cut them into passages, embed those, find facts.
import { libraryFile, libraryKey, libraryPrefix } from "@repo/shared/library";
import { presignDownload, presignUpload } from "@repo/shared/r2-sign";
import { startWork, workResult } from "@repo/shared/rag-client";
import { eq } from "drizzle-orm";
import { db } from "../db";
import { facts } from "./facts";
import { afterRead, fail, toIndex } from "./finish";
import { embed, index } from "./passages";
import {
	addJobs,
	holdPages,
	type Job,
	markDone,
	payPages,
	type Step,
	setCall,
	setFile,
} from "./work";

const HOUR = 60 * 60;
const PAGES_AT_ONCE = 10;

export async function startOpen(
	file: { id: string; userId: string; name: string },
	password?: string,
) {
	const [url, put] = await Promise.all([
		presignDownload(libraryKey(file), file.name, HOUR),
		presignUpload(
			`${libraryPrefix(file.userId, file.id)}view.pdf`,
			{ name: "view.pdf", type: "application/pdf" },
			HOUR,
		),
	]);
	return startWork("open", { url, put, name: file.name, password });
}

const REFUSED = {
	unreadable: "This file is damaged, or it is a kind we can't read.",
	"too-big": "This file is too big to read. Split it and add the parts.",
};

const open: Step = async (job, file) => {
	if (!job.callId) {
		await setCall(job, await startOpen(file));
		return "wait";
	}
	const r = await workResult("open", job.callId);
	if (!r) return "wait";
	if ("error" in r) {
		if (!(await markDone(job))) return "over";
		if (r.error !== "password") await fail(job.fileId, REFUSED[r.error]);
		else
			await setFile(job.fileId, {
				status: "locked",
				note: "This file needs its password.",
			});
		return "over";
	}
	if ("blocks" in r) {
		if (await markDone(job, r.blocks)) {
			const pages = Math.max(1, ...r.blocks.map((b) => b.page));
			await setFile(job.fileId, { pages, pagesDone: pages });
		}
		await toIndex(file);
		return "over";
	}
	await setFile(job.fileId, {
		pages: r.pages,
		viewKey: r.converted
			? `${libraryPrefix(file.userId, file.id)}view.pdf`
			: null,
	});
	await addJobs(
		file,
		"read",
		Array.from({ length: Math.ceil(r.pages / PAGES_AT_ONCE) }, (_, i) => ({
			from: i * PAGES_AT_ONCE + 1,
			count: Math.min(PAGES_AT_ONCE, r.pages - i * PAGES_AT_ONCE),
		})),
	);
	await markDone(job);
	return "over";
};

const read: Step = async (job, file) => {
	if (!job.callId) {
		if (!(await holdPages(job, job.count))) return "over";
		const key = file.viewKey ?? libraryKey(file);
		const name = file.viewKey ? "view.pdf" : file.name;
		const url = await presignDownload(key, name, HOUR);
		const args = { url, name, start: job.from, count: job.count };
		await setCall(job, await startWork("read", args));
		return "wait";
	}
	const r = await workResult("read", job.callId);
	if (!r) return "wait";
	// A page nobody could read costs nothing.
	await payPages(job, job.count - r.gaps.length, file.name);
	await afterRead(job, file, r.blocks, r.gaps);
	return "over";
};

const STEPS: Record<Job["step"], Step> = { open, read, index, embed, facts };

export async function runStep(job: Job) {
	const [file] = await db
		.select()
		.from(libraryFile)
		.where(eq(libraryFile.id, job.fileId));
	return file ? STEPS[job.step](job, file) : "over";
}

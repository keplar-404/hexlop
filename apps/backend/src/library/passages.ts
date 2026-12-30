// Pages into passages, passages into vectors.
import { libraryJob, libraryPassage } from "@repo/shared/library";
import { toPassages } from "@repo/shared/library-split";
import { startWork, workResult } from "@repo/shared/rag-client";
import { and, asc, eq, gte, lt, sql } from "drizzle-orm";
import { db } from "../db";
import { afterEmbed, fail } from "./finish";
import {
	addJobs,
	holdPages,
	markDone,
	payPages,
	type Step,
	setCall,
} from "./work";

// What the embedding model reads in one go: neighbours give each passage its meaning. The model takes
// 32,768 tokens; in the worst script one letter is one token.
const WINDOW = 28_000;
// Files that need no reader (text, sheets) are charged by their length.
const CHARS_A_PAGE = 3_000;

export function windows(sizes: number[]) {
	const out: { from: number; count: number }[] = [];
	let size = 0;
	sizes.forEach((s, n) => {
		const last = out.at(-1);
		if (last && size + s <= WINDOW) {
			last.count++;
			size += s;
		} else {
			out.push({ from: n, count: 1 });
			size = s;
		}
	});
	return out;
}

export const index: Step = async (job, file) => {
	const parts = await db
		.select({ step: libraryJob.step, result: libraryJob.result })
		.from(libraryJob)
		.where(eq(libraryJob.fileId, file.id))
		.orderBy(asc(libraryJob.from));
	const read = parts.some((p) => p.step === "read");
	const passages = toPassages(parts.flatMap((p) => p.result ?? []));
	if (!passages.length) {
		if (await markDone(job)) await fail(file.id, "No text was found in it.");
		return "over";
	}
	const sizes = passages.map((p) => p.heading.length + p.text.length);
	if (!read) {
		const chars = sizes.reduce((a, b) => a + b, 0);
		const pages = Math.ceil(chars / CHARS_A_PAGE);
		if (!(await holdPages(job, pages))) return "over";
		await payPages(job, pages, file.name);
	}
	await db.transaction(async (tx) => {
		await tx.delete(libraryPassage).where(eq(libraryPassage.fileId, file.id));
		for (let i = 0; i < passages.length; i += 500)
			await tx.insert(libraryPassage).values(
				passages.slice(i, i + 500).map((p) => ({
					...p,
					fileId: file.id,
					userId: file.userId,
				})),
			);
		// The passages hold it all now.
		await tx
			.update(libraryJob)
			.set({ result: null })
			.where(eq(libraryJob.fileId, file.id));
	});
	await addJobs(file, "embed", windows(sizes));
	await markDone(job);
	return "over";
};

export const embed: Step = async (job, file) => {
	if (!job.callId) {
		const rows = await db
			.select({ text: libraryPassage.text })
			.from(libraryPassage)
			.where(
				and(
					eq(libraryPassage.fileId, file.id),
					gte(libraryPassage.n, job.from),
					lt(libraryPassage.n, job.from + job.count),
				),
			)
			.orderBy(asc(libraryPassage.n));
		const passages = rows.map((r) => r.text);
		await setCall(job, await startWork("embed", { passages }));
		return "wait";
	}
	const r = await workResult("embed", job.callId);
	if (!r) return "wait";
	if (r.vectors.length !== job.count)
		throw new Error(`embed: ${r.vectors.length} vectors for ${job.count}`);
	await db.execute(sql`
		update library_passage p set embedding = v.value::text::halfvec
		from jsonb_array_elements(${JSON.stringify(r.vectors)}::jsonb) with ordinality v(value, i)
		where p.file_id = ${file.id} and p.n = ${job.from}::int + v.i - 1`);
	await markDone(job);
	await afterEmbed(file);
	return "over";
};

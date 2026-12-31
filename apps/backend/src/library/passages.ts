// Pages into passages, passages into vectors.
import { libraryJob, libraryPassage } from "@repo/shared/library";
import { embedPassages } from "@repo/shared/library-embed";
import { toPassages } from "@repo/shared/library-split";
import { and, asc, eq, gte, lt, sql } from "drizzle-orm";
import { db } from "../db";
import { afterEmbed, fail } from "./finish";
import { withoutRepeats } from "./page-check";
import { addJobs, markDone, type Step } from "./work";

// What the embedding model reads in one go: neighbours give each passage its meaning. The model takes
// 32,768 tokens; in the worst script one letter is one token.
const WINDOW = 28_000;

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
		.select({ result: libraryJob.result })
		.from(libraryJob)
		.where(eq(libraryJob.fileId, file.id))
		.orderBy(asc(libraryJob.from));
	const passages = toPassages(
		withoutRepeats(
			// What a picture says goes after the text of the page it stands on.
			parts.flatMap((p) => p.result ?? []).sort((a, b) => a.page - b.page),
		),
	);
	if (!passages.length) {
		if (await markDone(job)) await fail(file.id, "No text was found in it.");
		return;
	}
	const sizes = passages.map((p) => p.heading.length + p.text.length);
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
};

export const embed: Step = async (job, file) => {
	const rows = await db
		.select({ heading: libraryPassage.heading, text: libraryPassage.text })
		.from(libraryPassage)
		.where(
			and(
				eq(libraryPassage.fileId, file.id),
				gte(libraryPassage.n, job.from),
				lt(libraryPassage.n, job.from + job.count),
			),
		)
		.orderBy(asc(libraryPassage.n));
	// "The rent is 900" alone doesn't say whose: the file's name and the heading do.
	const vectors = await embedPassages(
		rows.map((r) => [file.name, r.heading, r.text].filter(Boolean).join("\n")),
	);
	if (vectors.length !== job.count)
		throw new Error(`embed: ${vectors.length} vectors for ${job.count}`);
	await db.execute(sql`
		update library_passage p set embedding = v.value::text::halfvec
		from jsonb_array_elements(${JSON.stringify(vectors)}::jsonb) with ordinality v(value, i)
		where p.file_id = ${file.id} and p.n = ${job.from}::int + v.i - 1`);
	await markDone(job);
	await afterEmbed(file);
};

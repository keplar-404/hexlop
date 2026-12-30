// Finds the passages that answer a question: by meaning and by exact words, then the re-ranker picks.
import { sql } from "drizzle-orm";
import { type Db, rowsOf } from "./db";
import { embedQuery, ragReady, rerank } from "./rag-client";

const CANDIDATES = 50;
export type Hit = {
	fileId: string;
	n: number;
	name: string;
	page: number;
	heading: string;
	text: string;
	unsure: boolean;
};

// Any of the words, not all: a question holds words its answer doesn't. Letters and digits only, so
// nothing typed here can break the query.
export const anyWord = (q: string) =>
	[...new Set(q.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])]
		.slice(0, 40)
		.map((w) => `'${w}'`)
		.join(" | ");

// Exact search over the user's own rows. shortcut: no vector index; add HNSW when one user has
// so many passages that this gets slow (past ~100,000).
async function candidates(
	db: Db,
	userId: string,
	query: string,
	vector: number[] | null,
	fileId?: string,
) {
	const only = fileId ? sql`and p.file_id = ${fileId}` : sql``;
	const words = anyWord(query);
	const byMeaning = vector
		? sql`select p.file_id, p.n, row_number() over (order by p.embedding <=> ${JSON.stringify(vector)}::halfvec) as place
			from library_passage p where p.user_id = ${userId} and p.embedding is not null ${only}
			order by place limit ${CANDIDATES}`
		: sql`select null::text as file_id, null::int as n, null::bigint as place where false`;
	const byWords = words
		? sql`select p.file_id, p.n, row_number() over (order by ts_rank_cd(p.words, q) desc, p.file_id, p.n) as place
			from library_passage p, to_tsquery('simple', ${words}) q
			where p.user_id = ${userId} and p.words @@ q ${only}
			order by place limit ${CANDIDATES}`
		: sql`select null::text as file_id, null::int as n, null::bigint as place where false`;
	return rowsOf<Hit>(
		await db.execute(sql`
			with a as (${byMeaning}), b as (${byWords}),
			best as (
				select file_id, n, sum(1.0 / (60 + place)) as score
				from (select * from a union all select * from b) x
				group by file_id, n order by score desc limit ${CANDIDATES}
			)
			select p.file_id as "fileId", p.n, f.name, p.page, p.heading, p.text, p.unsure
			from best join library_passage p on p.file_id = best.file_id and p.n = best.n
			join library_file f on f.id = p.file_id
			order by best.score desc`),
	);
}

export async function searchLibrary(
	db: Db,
	userId: string,
	query: string,
	{ limit = 10, fileId }: { limit?: number; fileId?: string } = {},
): Promise<{ hits: Hit[]; wordsOnly: boolean }> {
	// The GPU may still be waking up: exact words answer alone rather than not at all.
	const vector = ragReady()
		? await embedQuery(query).catch((e) => {
				console.error("library: search without meaning", e);
				return null;
			})
		: null;
	const found = await candidates(db, userId, query, vector, fileId);
	if (!vector || found.length < 2)
		return { hits: found.slice(0, limit), wordsOnly: !vector };
	const scores = await rerank(
		query,
		found.map((h) => [h.name, h.heading, h.text].filter(Boolean).join("\n")),
	).catch((e) => {
		console.error("library: search without re-ranking", e);
		return null;
	});
	if (scores?.length !== found.length)
		return { hits: found.slice(0, limit), wordsOnly: false };
	const order = found
		.map((hit, i) => ({ hit, score: scores[i] }))
		.sort((a, b) => b.score - a.score);
	return { hits: order.slice(0, limit).map((x) => x.hit), wordsOnly: false };
}

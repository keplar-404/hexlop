// Finds the passages that answer a question: by meaning and by exact words, merged.
import { sql } from "drizzle-orm";
import { type Db, rowsOf } from "./db";
import { embedQuery } from "./library-embed";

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

// The words with a digit in them: INV-7694, HX-620, 1,847.50.
export const codesOf = (q: string) =>
	(q.match(/[\p{L}\p{N}][^\s?!"()]*/gu) ?? [])
		.filter((w) => /\p{N}/u.test(w))
		.map((w) => w.replace(/[^\p{L}\p{N}]+$/u, ""))
		.slice(0, 10);

// Meaning finds nearly everything but codes and numbers. Other words would only pull up long texts that
// share "what did the" with the question; without the meaning they are all we have.
function wordQuery(query: string, all: boolean) {
	if (all) {
		const words = anyWord(query);
		return words ? sql`to_tsquery('simple', ${words})` : null;
	}
	const codes = codesOf(query).map(
		(c) => sql`phraseto_tsquery('simple', ${c})`,
	);
	return codes.length ? sql.join(codes, sql` || `) : null;
}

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
	const words = wordQuery(query, !vector);
	const byMeaning = vector
		? sql`select p.file_id, p.n, row_number() over (order by p.embedding <=> ${JSON.stringify(vector)}::halfvec) as place
			from library_passage p where p.user_id = ${userId} and p.embedding is not null ${only}
			order by place limit ${CANDIDATES}`
		: sql`select null::text as file_id, null::int as n, null::bigint as place where false`;
	const byWords = words
		? sql`select p.file_id, p.n, row_number() over (order by ts_rank_cd(p.words, q) desc, p.file_id, p.n) as place
			from library_passage p, (select ${words} as q) w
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
	// The embedding model may be down: exact words answer alone rather than not at all.
	const vector = await embedQuery(query).catch((e) => {
		console.error("library: search without meaning", e);
		return null;
	});
	const found = await candidates(db, userId, query, vector, fileId);
	return { hits: found.slice(0, limit), wordsOnly: !vector };
}

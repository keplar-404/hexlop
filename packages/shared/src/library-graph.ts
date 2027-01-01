// Reads the graph made from the user's files. Every link names the passage that says it.
import { sql } from "drizzle-orm";
import { type Db, rowsOf } from "./db";
import { normName } from "./library-facts";

export type Dot = { id: string; name: string; kind: string; links: number };
export type Line = {
	from: string;
	to: string;
	label: string;
	fileId: string;
	n: number;
};

// The dots with the most links first: past this a browser can't move them smoothly.
const MAX_DOTS = 3_000;
const MAX_LINES = 12_000;

// The whole graph, files included as dots of their own ("file:<id>").
export async function wholeGraph(db: Db, userId: string, fileId?: string) {
	const only = fileId ? sql`and l.file_id = ${fileId}` : sql``;
	const [dots, files, lines] = await Promise.all([
		db.execute(sql`
			select d.id, d.name, d.kind, count(*)::int as links
			from library_node d join library_link l on d.id in (l.from_id, l.to_id)
			where d.user_id = ${userId} and l.user_id = ${userId} ${only}
			group by d.id order by links desc, d.id limit ${MAX_DOTS + 1}`),
		db.execute(sql`
			select 'file:' || f.id as id, f.name, 'file' as kind, count(distinct l.to_id)::int as links, f.created_at as at
			from library_file f left join library_link l on l.file_id = f.id
			where f.user_id = ${userId} and f.status = 'ready' ${fileId ? sql`and f.id = ${fileId}` : sql``}
			group by f.id order by f.created_at desc limit ${MAX_DOTS}`),
		db.execute(sql`
			select distinct on (coalesce(l.from_id, 'file:' || l.file_id), l.to_id, l.label)
				coalesce(l.from_id, 'file:' || l.file_id) as "from", l.to_id as "to", l.label, l.file_id as "fileId", l.n
			from library_link l where l.user_id = ${userId} ${only}
			order by coalesce(l.from_id, 'file:' || l.file_id), l.to_id, l.label, l.n limit ${MAX_LINES}`),
	]);
	const things = rowsOf<Dot>(dots);
	const nodes = [
		...rowsOf<Dot & { at?: string }>(files),
		...things.slice(0, MAX_DOTS),
	];
	const shown = new Set(nodes.map((d) => d.id));
	return {
		dots: nodes,
		lines: rowsOf<Line>(lines).filter(
			(l) => shown.has(l.from) && shown.has(l.to),
		),
		more: things.length > MAX_DOTS,
	};
}

export async function findDots(db: Db, userId: string, name: string) {
	const norm = normName(name).replace(/[\\%_]/g, "\\$&");
	if (!norm) return [];
	return rowsOf<Dot>(
		await db.execute(sql`
			select d.id, d.name, d.kind,
				(select count(*)::int from library_link l where d.id in (l.from_id, l.to_id)) as links
			from library_node d
			where d.user_id = ${userId} and d.norm like ${`%${norm}%`}
			order by d.norm = ${normName(name)} desc, links desc limit 8`),
	);
}

export type Said = Line & { fromName: string; toName: string; file: string };
const SAID = sql`
	select l.from_id as "from", l.to_id as "to", l.label, l.file_id as "fileId", l.n,
		coalesce(a.name, f.name) as "fromName", b.name as "toName", f.name as file
	from library_link l
	left join library_node a on a.id = l.from_id
	join library_node b on b.id = l.to_id
	join library_file f on f.id = l.file_id`;
export const linksOf = async (
	db: Db,
	userId: string,
	ids: string[],
	max = 60,
) =>
	ids.length
		? rowsOf<Said>(
				await db.execute(sql`
			${SAID} where l.user_id = ${userId}
				and (l.from_id in ${ids} or l.to_id in ${ids})
			order by l.from_id is null, l.file_id, l.n limit ${max}`),
			)
		: [];

// What else the files say about the things named in these passages, other files first: a search finds
// text that looks like the question, this finds what is one step away from the answer.
export async function factsNear(
	db: Db,
	userId: string,
	places: { fileId: string; n: number }[],
	max = 10,
) {
	if (!places.length) return [];
	const here = sql`(${sql.join(
		places.map((p) => sql`(${p.fileId}, ${p.n}::int)`),
		sql`, `,
	)})`;
	const named = sql`(select x.id from library_link s, lateral (values (s.from_id), (s.to_id)) x(id)
		where s.user_id = ${userId} and (s.file_id, s.n) in ${here} and x.id is not null)`;
	return rowsOf<Said>(
		await db.execute(sql`${SAID}
			where l.user_id = ${userId} and l.from_id is not null and (l.file_id, l.n) not in ${here}
				and (l.from_id in ${named} or l.to_id in ${named})
			order by l.file_id in ${places.map((p) => p.fileId)}, l.file_id, l.n limit ${max}`),
	);
}

// How two things connect: one step out from the start at a time, at most 4 steps.
export async function pathBetween(
	db: Db,
	userId: string,
	start: string,
	goal: string,
): Promise<Said[] | null> {
	const came = new Map<string, Said | null>([[start, null]]);
	let edge = [start];
	for (let step = 0; step < 4 && edge.length && !came.has(goal); step++) {
		const next: string[] = [];
		for (const l of await linksOf(db, userId, edge, 5_000)) {
			if (!l.from) continue;
			for (const [here, there] of [
				[l.from, l.to],
				[l.to, l.from],
			])
				if (edge.includes(here) && !came.has(there)) {
					came.set(there, l);
					next.push(there);
				}
		}
		edge = next.slice(0, 500);
	}
	if (!came.has(goal)) return null;
	const path: Said[] = [];
	for (let at = goal; at !== start; ) {
		const l = came.get(at);
		if (!l) break;
		path.unshift(l);
		at = l.from === at ? l.to : l.from;
	}
	return path;
}

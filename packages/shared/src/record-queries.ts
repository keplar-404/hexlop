import {
	and,
	count,
	desc,
	eq,
	ilike,
	inArray,
	lte,
	ne,
	or,
	sql,
} from "drizzle-orm";
import type { Db } from "./db";
import { MAX_DETAILS, MAX_RECORDS, PAGE, record } from "./records";

export type RecordInput = {
	kind: string;
	name: string;
	// Left out: stays as it was. Empty: cleared.
	status?: string;
	due?: string;
	details?: Record<string, string>;
};
export type RecordFilter = {
	kind?: string;
	status?: string;
	query?: string;
	dueBy?: string;
	from?: number;
};

const keyOf = (name: string) => name.trim().toLowerCase();

export async function findRecords(db: Db, userId: string, f: RecordFilter) {
	const like = `%${(f.query ?? "").replace(/[\\%_]/g, "\\$&")}%`;
	const where = and(
		eq(record.userId, userId),
		f.kind ? eq(record.kind, f.kind) : undefined,
		f.status
			? ilike(record.status, f.status.replace(/[\\%_]/g, "\\$&"))
			: undefined,
		f.query
			? or(ilike(record.name, like), sql`${record.details}::text ilike ${like}`)
			: undefined,
		f.dueBy ? and(ne(record.due, ""), lte(record.due, f.dueBy)) : undefined,
	);
	const [rows, [{ total }]] = await Promise.all([
		db
			.select({
				id: record.id,
				kind: record.kind,
				name: record.name,
				status: record.status,
				due: record.due,
				details: record.details,
				updatedAt: record.updatedAt,
			})
			.from(record)
			.where(where)
			.orderBy(f.dueBy ? record.due : desc(record.updatedAt), record.id)
			.limit(PAGE)
			.offset(f.from ?? 0),
		db.select({ total: count() }).from(record).where(where),
	]);
	return { records: rows, total };
}

export const recordKinds = (db: Db, userId: string) =>
	db
		.select({ kind: record.kind, count: count() })
		.from(record)
		.where(eq(record.userId, userId))
		.groupBy(record.kind)
		.orderBy(desc(count()));

// Adds records, or updates the ones with the same kind and name. In one statement, so two agents
// saving the same customer at once make one record and lose nothing.
export async function saveRecords(
	db: Db,
	userId: string,
	inputs: RecordInput[],
) {
	const [{ n }] = await db
		.select({ n: count() })
		.from(record)
		.where(eq(record.userId, userId));
	if (n >= MAX_RECORDS)
		return { error: `All ${MAX_RECORDS} records are used. Delete some first.` };
	// The same one twice in a call: the later words win.
	const rows = new Map<string, RecordInput>();
	for (const r of inputs) {
		const id = `${r.kind}\n${keyOf(r.name)}`;
		const before = rows.get(id);
		rows.set(id, {
			...before,
			...r,
			details: { ...before?.details, ...r.details },
		});
	}
	const saved = await db
		.insert(record)
		.values(
			[...rows.values()].map((r) => ({
				...r,
				id: crypto.randomUUID(),
				userId,
				name: r.name.trim(),
				key: keyOf(r.name),
			})),
		)
		.onConflictDoUpdate({
			target: [record.userId, record.kind, record.key],
			set: {
				status: sql`coalesce(excluded.status, ${record.status})`,
				due: sql`coalesce(excluded.due, ${record.due})`,
				details: sql`${record.details} || excluded.details`,
				updatedAt: new Date(),
			},
			setWhere: sql`length((${record.details} || excluded.details)::text) <= ${MAX_DETAILS}`,
		})
		.returning({ id: record.id, kind: record.kind, key: record.key });
	const done = new Set(saved.map((r) => `${r.kind}\n${r.key}`));
	return {
		saved: saved.length,
		full: [...rows].filter(([id]) => !done.has(id)).map(([, r]) => r.name),
	};
}

export async function deleteRecords(db: Db, userId: string, ids: string[]) {
	const gone = await db
		.delete(record)
		.where(and(eq(record.userId, userId), inArray(record.id, ids)))
		.returning({ id: record.id });
	return gone.length;
}

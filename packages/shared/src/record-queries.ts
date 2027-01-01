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
import { keyOf, PAGE, record } from "./records";

export type RecordFilter = {
	kind?: string;
	status?: string;
	query?: string;
	dueBy?: string;
	from?: number;
};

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

// With a name, only if it is still that record's: what the user approved is a name, not an id.
export const deleteRecords = (
	db: Db,
	userId: string,
	records: { id: string; name?: string }[],
) =>
	db
		.delete(record)
		.where(
			and(
				eq(record.userId, userId),
				// Without it an empty list would match every record.
				inArray(
					record.id,
					records.map((r) => r.id),
				),
				or(
					...records.map(({ id, name }) =>
						and(
							eq(record.id, id),
							name === undefined ? undefined : eq(record.key, keyOf(name)),
						),
					),
				),
			),
		)
		.returning({ id: record.id });

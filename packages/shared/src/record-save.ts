import { count, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "./db";
import { keyOf, MAX_DETAILS, MAX_RECORDS, record } from "./records";

export type RecordInput = {
	kind: string;
	name: string;
	// Left out: stays as it was. Empty: cleared.
	status?: string;
	due?: string;
	details?: Record<string, string>;
};

// Adds records, or updates the ones with the same kind and name. In one statement, so two agents
// saving the same customer at once make one record and lose nothing. With `addOnly` the ones already
// there stay as they are.
export async function saveRecords(
	db: Db,
	userId: string,
	inputs: RecordInput[],
	addOnly = false,
) {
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
	const full: string[] = [];
	for (const [id, r] of rows)
		if (JSON.stringify(r.details).length > MAX_DETAILS) {
			full.push(r.name);
			rows.delete(id);
		}
	if (!rows.size) return { saved: 0, full };
	const there = inArray(sql`${record.kind} || chr(10) || ${record.key}`, [
		...rows.keys(),
	]);
	const [{ n, known }] = await db
		.select({
			n: count(),
			known: sql<number>`count(*) filter (where ${there})`.mapWith(Number),
		})
		.from(record)
		.where(eq(record.userId, userId));
	const added = rows.size - known;
	if (added && n + added > MAX_RECORDS)
		return {
			error: `Nothing was saved: ${added} of these are new, and only ${Math.max(0, MAX_RECORDS - n)} more fit (${MAX_RECORDS} at most). Changing records still works.`,
		};
	const insert = db.insert(record).values(
		[...rows.values()].map((r) => ({
			...r,
			id: crypto.randomUUID(),
			userId,
			name: r.name.trim(),
			key: keyOf(r.name),
		})),
	);
	const target = [record.userId, record.kind, record.key];
	const details = sql`${record.details} || excluded.details`;
	const saved = await (addOnly
		? insert.onConflictDoNothing({ target })
		: insert.onConflictDoUpdate({
				target,
				set: {
					status: sql`coalesce(excluded.status, ${record.status})`,
					due: sql`coalesce(excluded.due, ${record.due})`,
					details,
					updatedAt: new Date(),
				},
				// One that is too large already can still change, as long as it doesn't grow.
				setWhere: sql`length((${details})::text) <= greatest(${MAX_DETAILS}, length(${record.details}::text))`,
			})
	).returning({ kind: record.kind, key: record.key });
	const done = new Set(saved.map((r) => `${r.kind}\n${r.key}`));
	const left = [...rows].filter(([id]) => !done.has(id)).map(([, r]) => r.name);
	return addOnly
		? { saved: saved.length, full, kept: left }
		: { saved: saved.length, full: [...full, ...left] };
}

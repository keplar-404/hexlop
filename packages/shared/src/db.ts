import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

// neon-serverless returns `{ rows }`, neon-http the array itself: one reader for both drivers.
export const rowsOf = <T>(r: unknown) =>
	((r as { rows?: T[] }).rows ?? (r as T[])) as T[];

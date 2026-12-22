import { zValidator } from "@hono/zod-validator";
import { routine } from "@repo/shared/routines";
import { sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import type { Env } from "./auth";
import { db } from "./db";
import { uuidParam as id } from "./params";
import { mine } from "./routines-lib";

export const routineChart = new Hono<Env>()
	// Runs counted per day/week/month/year in the routine's timezone, for its chart.
	.get(
		"/:id/chart",
		id,
		zValidator(
			"query",
			z.object({
				unit: z.enum(["day", "week", "month", "year"]),
				from: z.iso.date(),
				to: z.iso.date(),
			}),
		),
		async (c) => {
			const userId = c.get("user").id;
			const rid = c.req.valid("param").id;
			const { unit, from, to } = c.req.valid("query");
			const days = (Date.parse(to) - Date.parse(from)) / 86_400_000;
			// Caps the bars: a year of days, 20 years of anything else.
			if (days < 0)
				return c.json({ error: "End date is before start date" }, 400);
			if (days > (unit === "day" ? 366 : 7305))
				return c.json({ error: "Range too long" }, 400);
			const [r] = await db
				.select({ tz: routine.timezone })
				.from(routine)
				.where(mine(userId, rid));
			if (!r) return c.json({ error: "Not found" }, 404);
			const { rows } = await db.execute<{
				at: string;
				ok: number;
				failed: number;
			}>(sql`
				select to_char(g, 'YYYY-MM-DD') at,
					count(*) filter (where r.status = 'ok')::int ok,
					count(*) filter (where r.status = 'failed')::int failed
				from generate_series(date_trunc(${unit}, ${from}::timestamp), date_trunc(${unit}, ${to}::timestamp), ('1 ' || ${unit})::interval) g
				left join user_routine_run r on r.routine_id = ${rid} and r.user_id = ${userId}
					and date_trunc(${unit}, r.started_at at time zone 'UTC' at time zone ${r.tz}) = g
				group by g order by g`);
			return c.json({ bars: rows }, 200);
		},
	);

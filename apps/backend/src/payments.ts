// Test payments module: "buy" a plan or a credit pack with one click, no money moves.
// Off unless K4_TEST_PAYMENTS=1. Delete this file and its route in index.ts to remove it.
import { zValidator } from "@hono/zod-validator";
import { credits, PACK, PLANS, type Plan } from "@repo/shared/credits";
import { sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { type Env, requireUser } from "./auth";
import { db } from "./db";

export const payments = new Hono<Env>()
	.use(requireUser)
	.post(
		"/",
		zValidator(
			"json",
			z.object({ item: z.enum(["basic", "standard", "premium", "pack"]) }),
		),
		async (c) => {
			// Free credits for anyone who calls it, so never on unless asked for.
			if (process.env.K4_TEST_PAYMENTS !== "1")
				return c.json({ error: "Test payments are off." }, 404);
			const userId = c.get("user").id;
			const { item } = c.req.valid("json");
			await credits(db, userId); // makes the row on first use
			const key = `test:${userId}:${crypto.randomUUID()}`;
			if (item === "pack") {
				// Bought credits go to `extra`, as a real pack will; the ledger row is the purchase history.
				await db.execute(sql`
				with l as (
					insert into credit_ledger (id, user_id, delta, reason, note)
					values (${key}, ${userId}, ${PACK.credits}, 'pack', 'Credit pack (test)')
					returning 1
				)
				update user_credit set extra = extra + ${PACK.credits}
				where user_id = ${userId} and exists (select 1 from l)`);
			} else {
				// A plan switch starts a fresh period with that plan's full grant.
				const p = PLANS[item as Plan];
				await db.execute(sql`
				with l as (
					insert into credit_ledger (id, user_id, delta, reason, note)
					values (${key}, ${userId}, ${p.credits}, 'plan', ${`${p.name} plan (test)`})
					returning 1
				)
				update user_credit set plan = ${item}, monthly = ${p.credits},
					period_end = now() + interval '1 month'
				where user_id = ${userId} and exists (select 1 from l)`);
			}
			return c.json({ ok: true }, 200);
		},
	);

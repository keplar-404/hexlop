// Test payments module: "buy" a plan or a credit pack with one click, no money moves.
// Off unless HEXLOP_TEST_PAYMENTS=1. Delete this file and its route in index.ts to remove it.
// Goes through the same billing rules as a real payment (provider "test").
import { zValidator } from "@hono/zod-validator";
import { toBasic } from "@repo/shared/billing";
import { applyEvent } from "@repo/shared/billing-apply";
import { credits, PACK, PAID, PLANS } from "@repo/shared/credits";
import { sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { type Env, requireUser } from "./auth";
import { db } from "./db";

export const payments = new Hono<Env>()
	.use(requireUser)
	.post(
		"/",
		zValidator("json", z.object({ item: z.enum(["basic", ...PAID, "pack"]) })),
		async (c) => {
			// Free credits for anyone who calls it, so never on unless asked for.
			if (process.env.HEXLOP_TEST_PAYMENTS !== "1")
				return c.json({ error: "Test payments are off." }, 404);
			const userId = c.get("user").id;
			const { item } = c.req.valid("json");
			if (item === "basic") {
				await credits(db, userId);
				await db.execute(
					sql`update user_credit set ${toBasic} where user_id = ${userId}`,
				);
				return c.json({ ok: true }, 200);
			}
			await applyEvent(db, "test", {
				type: "paid",
				paymentId: crypto.randomUUID(),
				userId,
				item,
				reason: item === "pack" ? "pack" : "new",
				cents: (item === "pack" ? PACK.price : PLANS[item].price) * 100,
			});
			return c.json({ ok: true }, 200);
		},
	);

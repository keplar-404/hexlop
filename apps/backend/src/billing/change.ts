import { zValidator } from "@hono/zod-validator";
import { billingBlocked, latestSubscription } from "@repo/shared/billing";
import { applyEvent } from "@repo/shared/billing-apply";
import { PAID, PLANS } from "@repo/shared/credits";

import { Hono } from "hono";
import { z } from "zod";
import type { Env } from "../auth";
import { db } from "../db";
import { limited } from "../redis";
import { provider } from "./provider";
import { off, RETURN, raw } from "./routes-lib";

export const billingChange = new Hono<Env>()
	// Upgrade (a checkout at full price, starts now), switch to a lower plan or cancel at period end, or keep
	// the current plan.
	.post(
		"/change",
		zValidator("json", z.object({ plan: z.enum(["basic", ...PAID]) })),
		async (c) => {
			if (!provider.ready()) return c.json(off, 404);
			const userId = c.get("user").id;
			if (await limited(`plan-change:${userId}`, 10, 60_000))
				return c.json({ error: "Too many requests" }, 429);
			const { plan } = c.req.valid("json");
			const sub = await latestSubscription(db, userId);
			if (!sub?.active)
				return plan === "basic"
					? c.json({ error: "You have no plan to cancel." }, 409)
					: c.json({ error: "No plan yet. Buy one first." }, 409);
			const id = raw(sub.id);
			let snap: Awaited<ReturnType<typeof provider.cancelAtPeriodEnd>>;
			let done: "cancelling" | "kept" | "scheduled";
			if (plan === sub.plan) {
				// "Keep my plan": undo a scheduled switch or cancellation.
				await provider.scheduleChange(id, null);
				snap = await provider.cancelAtPeriodEnd(id, false);
				done = "kept";
			} else if (plan === "basic") {
				snap = await provider.cancelAtPeriodEnd(id, true);
				done = "cancelling";
			} else if (!provider.sells(plan)) {
				return c.json(off, 404);
			} else if (PLANS[plan].price > PLANS[sub.plan].price) {
				if (await billingBlocked(db, userId))
					return c.json(
						{ error: "Purchases are paused on this account." },
						403,
					);
				const url = await provider
					.checkout(userId, plan, RETURN, true)
					.catch((e) => console.error("billing: upgrade checkout failed", e));
				if (!url)
					return c.json(
						{ error: "Could not open the checkout. Try again." },
						502,
					);
				return c.json({ done: "checkout", url }, 200);
			} else if (sub.cancel_at_period_end) {
				// Undoing the cancel for them could leave the old price renewing if the switch then failed.
				return c.json(
					{ error: "Your plan is set to end. Undo that first, then switch." },
					409,
				);
			} else {
				snap = await provider.scheduleChange(id, plan);
				done = "scheduled";
			}
			await applyEvent(db, provider.name, { ...snap, userId });
			return c.json({ done, periodEnd: snap.periodEnd }, 200);
		},
	);

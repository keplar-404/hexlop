// Billing module (HTTP): checkout, plan changes, the provider's webhook and a refund-review view.
// Credits change only in the webhook (packages/shared/src/billing-apply.ts), never on the browser's word.
import { zValidator } from "@hono/zod-validator";
import {
	billingBlocked,
	latestSubscription,
	paymentsWithUse,
} from "@repo/shared/billing";
import { applyEvent } from "@repo/shared/billing-apply";
import { credits, PAID } from "@repo/shared/credits";

import { utc } from "@repo/shared/time";
import { Hono } from "hono";
import { z } from "zod";
import { type Env, requireUser } from "../auth";
import { db } from "../db";
import { limited } from "../redis";
import { billingChange } from "./change";
import { provider } from "./provider";
import { off, RETURN, raw } from "./routes-lib";

// Free test credits next to real payments would let anyone skip paying: refuse to start.
if (
	process.env.HEXLOP_TEST_PAYMENTS === "1" &&
	provider.ready() &&
	provider.live()
)
	throw new Error(
		"HEXLOP_TEST_PAYMENTS=1 with live payment keys. Turn one off.",
	);

export const billing = new Hono<Env>()
	.use(requireUser)
	// The plan card's state: renewal date, a scheduled switch or cancellation.
	.get("/", async (c) => {
		const userId = c.get("user").id;
		const sub = await latestSubscription(db, userId);
		return c.json(
			{
				ready: provider.ready(),
				plans: PAID.filter((p) => provider.sells(p)),
				blocked: await billingBlocked(db, userId),
				subscription: sub?.active
					? {
							plan: sub.plan,
							periodEnd: sub.period_end
								? utc(sub.period_end).toISOString()
								: null,
							cancelAtPeriodEnd: sub.cancel_at_period_end,
							scheduledPlan: sub.scheduled_plan,
						}
					: null,
			},
			200,
		);
	})
	// Buy a pack, or a first plan. Plan changes go through /change.
	.post(
		"/checkout",
		zValidator("json", z.object({ item: z.enum([...PAID, "pack"]) })),
		async (c) => {
			const { item } = c.req.valid("json");
			if (!provider.ready() || !provider.sells(item)) return c.json(off, 404);
			const userId = c.get("user").id;
			if (await limited(`checkout:${userId}`, 10, 60_000))
				return c.json({ error: "Too many requests" }, 429);
			if (await billingBlocked(db, userId))
				return c.json(
					{
						error:
							"Purchases are paused on this account because of a chargeback. Contact support.",
					},
					403,
				);
			if (item !== "pack" && (await latestSubscription(db, userId))?.active)
				return c.json(
					{ error: "You already have a plan. Change it instead." },
					409,
				);
			const url = await provider
				.checkout(userId, item, RETURN)
				.catch((e) => console.error("billing: checkout failed", e));
			if (!url)
				return c.json(
					{ error: "Could not open the checkout. Try again." },
					502,
				);
			return c.json({ url }, 200);
		},
	)
	.route("/", billingChange)
	// Refund review (admins only, ADMIN_USER_IDS=id1,id2): each payment and credits spent since.
	.get(
		"/admin/payments",
		zValidator("query", z.object({ user: z.string().min(1).max(200) })),
		async (c) => {
			const admins = (process.env.ADMIN_USER_IDS ?? "").split(",");
			if (!admins.includes(c.get("user").id))
				return c.json({ error: "Not found" }, 404);
			const { user } = c.req.valid("query");
			return c.json(
				{
					balance: await credits(db, user),
					payments: await paymentsWithUse(db, user),
				},
				200,
			);
		},
	);

// The provider calls this; no session. The signature is the auth.
export const billingWebhook = new Hono().post("/", async (c) => {
	if (!provider.ready()) return c.json(off, 404);
	let events: Awaited<ReturnType<typeof provider.parseWebhook>>;
	try {
		// Raw body: the signature covers the exact bytes.
		events = await provider.parseWebhook(
			await c.req.text(),
			Object.fromEntries(c.req.raw.headers),
		);
	} catch (e) {
		// A bad signature, or the provider API failing while reading it: either way the provider retries.
		console.warn("billing: webhook not read", (e as Error).message);
		return c.json({ error: "Webhook not accepted." }, 400);
	}
	// A failure answers 500, so the provider retries; every step is idempotent. A failed cancel waits
	// until the rest is applied: a buyer gets their credits even while the old plan can't be ended.
	let failed = false;
	for (const e of events) {
		const follow = await applyEvent(db, provider.name, e);
		if (follow.cancelSubscription)
			await provider.cancelNow(raw(follow.cancelSubscription)).catch((err) => {
				failed = true;
				console.error("billing: cancel failed", err);
			});
	}
	if (failed) return c.json({ error: "Cancel failed, send it again." }, 500);
	return c.text("ok", 200);
});

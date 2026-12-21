// Billing module (HTTP): checkout, plan changes, the provider's webhook and a refund-review view.
// Credits change only in the webhook (packages/shared/src/billing.ts), never on the browser's word.
import { zValidator } from "@hono/zod-validator";
import {
	applyEvent,
	billingBlocked,
	latestSubscription,
	paymentsWithUse,
} from "@repo/shared/billing";
import { credits, PLANS, utc } from "@repo/shared/credits";
import { overLimitInMemory } from "@repo/shared/rate-limit";
import { Hono } from "hono";
import { z } from "zod";
import { type Env, requireUser, webUrl } from "../auth";
import { db } from "../db";
import { provider, UpgradeUnavailable } from "./provider";

// Free test credits next to real payments would let anyone skip paying: refuse to start.
if (process.env.K4_TEST_PAYMENTS === "1" && provider.ready() && provider.live())
	throw new Error("K4_TEST_PAYMENTS=1 with live payment keys. Turn one off.");

// Providers only send buyers back to https (production). On http://localhost the buyer stays on the
// provider's success page and comes back by hand; the webhook still adds the credits.
const RETURN = webUrl.startsWith("https://")
	? `${webUrl}/dashboard/chat?billing=paid`
	: undefined;
// The provider's own id from our `${provider}:${id}` row id.
const raw = (rowId: string) => rowId.slice(provider.name.length + 1);
const off = { error: "Payments are off." } as const;

export const billing = new Hono<Env>()
	.use(requireUser)
	// The plan card's state: renewal date, a scheduled switch or cancellation.
	.get("/", async (c) => {
		const userId = c.get("user").id;
		const sub = await latestSubscription(db, userId);
		return c.json(
			{
				ready: provider.ready(),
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
		zValidator(
			"json",
			z.object({ item: z.enum(["standard", "premium", "pack"]) }),
		),
		async (c) => {
			if (!provider.ready()) return c.json(off, 404);
			const userId = c.get("user").id;
			if (overLimitInMemory(`checkout:${userId}`, 10, 60_000))
				return c.json({ error: "Too many requests" }, 429);
			if (await billingBlocked(db, userId))
				return c.json(
					{
						error:
							"Purchases are paused on this account because of a chargeback. Contact support.",
					},
					403,
				);
			const { item } = c.req.valid("json");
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
	// Upgrade now (prorated), downgrade or cancel at period end, or keep the current plan.
	.post(
		"/change",
		zValidator(
			"json",
			z.object({ plan: z.enum(["basic", "standard", "premium"]) }),
		),
		async (c) => {
			if (!provider.ready()) return c.json(off, 404);
			const userId = c.get("user").id;
			if (overLimitInMemory(`plan-change:${userId}`, 10, 60_000))
				return c.json({ error: "Too many requests" }, 429);
			const { plan } = c.req.valid("json");
			const sub = await latestSubscription(db, userId);
			if (!sub?.active)
				return plan === "basic"
					? c.json({ error: "You're on Basic already." }, 409)
					: c.json({ error: "No plan yet. Buy one first." }, 409);
			const id = raw(sub.id);
			let snap: Awaited<ReturnType<typeof provider.cancelAtPeriodEnd>>;
			let done: "upgraded" | "scheduled" | "cancelling" | "kept";
			if (plan === sub.plan) {
				// "Keep my plan": undo a scheduled switch or cancellation.
				await provider.scheduleChange(id, null);
				snap = await provider.cancelAtPeriodEnd(id, false);
				done = "kept";
			} else if (plan === "basic") {
				snap = await provider.cancelAtPeriodEnd(id, true);
				done = "cancelling";
			} else if (PLANS[plan].price > PLANS[sub.plan].price) {
				if (await billingBlocked(db, userId))
					return c.json(
						{ error: "Purchases are paused on this account." },
						403,
					);
				try {
					snap = await provider.upgradeNow(id, plan);
				} catch (e) {
					if (e instanceof UpgradeUnavailable) {
						await provider.cancelAtPeriodEnd(id, false);
						snap = await provider.scheduleChange(id, plan);
						await applyEvent(db, provider.name, { ...snap, userId });
						return c.json(
							{ done: "scheduled", periodEnd: snap.periodEnd },
							200,
						);
					}
					console.error("billing: upgrade failed", e);
					return c.json(
						{
							error:
								"Your bank needs to confirm this payment, or it was declined. Try again, or switch at your next renewal.",
						},
						402,
					);
				}
				done = "upgraded";
			} else {
				await provider.cancelAtPeriodEnd(id, false);
				snap = await provider.scheduleChange(id, plan);
				done = "scheduled";
			}
			await applyEvent(db, provider.name, { ...snap, userId });
			return c.json({ done, periodEnd: snap.periodEnd }, 200);
		},
	)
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
	// A failure answers 500, so the provider retries; every step is idempotent.
	for (const e of events) {
		const follow = await applyEvent(db, provider.name, e);
		if (follow.cancelSubscription)
			await provider
				.cancelNow(raw(follow.cancelSubscription))
				.catch((err) => console.error("billing: cancel failed", err));
	}
	return c.text("ok", 200);
});

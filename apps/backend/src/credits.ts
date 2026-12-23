import { billComputer } from "@repo/shared/computer-billing";
// Credits module: the user's plan, balance and recent spend, in one read.
import { creditLedger, credits, PACK, PLANS } from "@repo/shared/credits";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { Hono } from "hono";
import { type Env, requireUser } from "./auth";
import { db } from "./db";

// Purchases (plans, packs) and refunds. Spending is in `spent`.
const isPurchase = sql`(${creditLedger.delta} > 0 or ${creditLedger.reason} = 'refund')`;

export const usage = new Hono<Env>()
	.use(requireUser)
	.get("/", async (c) => {
		const userId = c.get("user").id;
		// Computer runs that ended (an idle timeout included) are billed before the page reads the balance.
		await billComputer(db, userId).catch((e) =>
			console.error("computer billing failed", e),
		);
		const me = await credits(db, userId);
		// The current period's start: paid periods are 30 days (the provider's billing period), Basic's a month.
		// Usage before it (e.g. before an upgrade started a new period) isn't "this month".
		const since = new Date(me.periodEnd);
		if (me.plan === "basic") since.setMonth(since.getMonth() - 1);
		else since.setTime(since.getTime() - 30 * 86_400_000);
		const mine = eq(creditLedger.userId, userId);
		const [spent, [buys]] = await Promise.all([
			db
				.select({
					reason: creditLedger.reason,
					used: sql<number>`-sum(${creditLedger.delta})::int`,
					today: sql<number>`coalesce(-sum(${creditLedger.delta}) filter (where ${creditLedger.createdAt} > now() - interval '1 day'), 0)::int`,
				})
				.from(creditLedger)
				.where(
					and(
						mine,
						gte(creditLedger.createdAt, since),
						sql`${creditLedger.delta} < 0`,
						// Billing module: a refund taking credits back isn't usage.
						sql`${creditLedger.reason} <> 'refund'`,
					),
				)
				.groupBy(creditLedger.reason),
			// Packs bought (refunds of packs taken off) and when the last purchase landed: the
			// page refetches the purchase list only when that time changes.
			db
				.select({
					bought: sql<number>`coalesce(sum(${creditLedger.delta}) filter (where ${creditLedger.reason} = 'pack' or (${creditLedger.reason} = 'refund' and ${creditLedger.note} like '%(credit pack)%')), 0)::int`,
					last: sql<string | null>`max(${creditLedger.createdAt})`,
				})
				.from(creditLedger)
				.where(and(mine, isPurchase)),
		]);
		return c.json(
			{
				plan: me.plan,
				monthly: me.monthly,
				extra: me.extra,
				left: me.left,
				grant: me.granted,
				periodEnd: me.periodEnd.toISOString(),
				spent,
				bought: buys?.bought ?? 0,
				lastPurchase: buys?.last ? new Date(buys.last).toISOString() : null,
				plans: PLANS,
				pack: PACK,
			},
			200,
		);
	})
	// Every purchase, newest first: read only when the page's saved list is out of date.
	.get("/purchases", async (c) => {
		const purchases = await db
			.select({
				reason: creditLedger.reason,
				delta: creditLedger.delta,
				note: creditLedger.note,
				at: creditLedger.createdAt,
			})
			.from(creditLedger)
			.where(and(eq(creditLedger.userId, c.get("user").id), isPurchase))
			.orderBy(desc(creditLedger.createdAt));
		return c.json({ purchases }, 200);
	});

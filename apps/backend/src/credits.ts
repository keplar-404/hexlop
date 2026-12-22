import { billComputer } from "@repo/shared/computer-power";
// Credits module: the user's plan, balance and recent spend, in one read.
import { creditLedger, credits, PACK, PLANS } from "@repo/shared/credits";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { Hono } from "hono";
import { type Env, requireUser } from "./auth";
import { db } from "./db";

export const usage = new Hono<Env>().use(requireUser).get("/", async (c) => {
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
	const [spent, purchases] = await Promise.all([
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
		db
			.select({
				reason: creditLedger.reason,
				delta: creditLedger.delta,
				note: creditLedger.note,
				at: creditLedger.createdAt,
			})
			.from(creditLedger)
			// Purchases (plans, packs) and refunds: every one, newest first. Spending is in `spent`.
			.where(
				and(
					mine,
					sql`(${creditLedger.delta} > 0 or ${creditLedger.reason} = 'refund')`,
				),
			)
			.orderBy(desc(creditLedger.createdAt)),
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
			purchases,
			plans: PLANS,
			pack: PACK,
		},
		200,
	);
});

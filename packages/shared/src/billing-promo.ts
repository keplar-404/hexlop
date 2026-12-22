import { sql } from "drizzle-orm";
import type { BillingEvent, FollowUp } from "./billing";
import { type Db, rowsOf } from "./db";

type Paid = Extract<BillingEvent, { type: "paid" }>;

// A promo code (ALPHA: first month free) works once per user, even from a second provider
// account: a repeat is recorded as promo_reused, grants nothing, and its subscription is
// cancelled. Renewals of the subscription that used it may carry the code too: they don't
// claim it again. Two payments at once: the unique index billing_payment_promo_once lets one
// insert win, and the other (lostRace) is treated as a repeat.
export function promoOnce(
	db: Db,
	e: Paid & { item: NonNullable<Paid["item"]> },
	id: (x: string) => string,
	userId: string,
) {
	const claim = e.reason === "renewal" ? null : (e.promo ?? null);
	const exists = async (q: ReturnType<typeof sql>) =>
		rowsOf(await db.execute(q)).length > 0;
	return {
		claim,
		usedBefore: async () =>
			!!claim &&
			exists(sql`
				select 1 from billing_payment where user_id = ${userId} and promo = ${claim}
				and id <> ${id(e.paymentId)} and status <> 'promo_reused' limit 1`),
		// After the paid insert: nothing stored under this id means another payment claimed it.
		lostRace: async () =>
			!!claim &&
			!(await exists(
				sql`select 1 from billing_payment where id = ${id(e.paymentId)}`,
			)),
		async reused(): Promise<FollowUp> {
			console.warn("billing: promo reused", e.paymentId, e.promo);
			await db.execute(sql`
				insert into billing_payment (id, user_id, item, cents, credits, status, promo)
				values (${id(e.paymentId)}, ${userId}, ${e.item}, ${e.cents}, 0, 'promo_reused', ${claim})
				on conflict (id) do nothing`);
			return e.subscriptionId
				? { cancelSubscription: id(e.subscriptionId) }
				: {};
		},
	};
}

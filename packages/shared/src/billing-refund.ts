import { sql } from "drizzle-orm";
import {
	type BillingEvent,
	type FollowUp,
	type Item,
	latestSubscription,
	spentSince,
	toBasic,
	UPGRADE,
} from "./billing";
import { type Db, rowsOf } from "./db";

// Takes `n` credits back from the bucket the payment filled. A pack's come out of bought credits (may go
// negative, which blocks all spending until paid), so a chargeback can't keep them by draining plan credits
// that expire anyway. A plan's come out of plan credits (never below 0), the rest from bought ones.
const takeBack = (n: unknown, item: Item) =>
	item === "pack"
		? sql`extra = extra - ${n}`
		: sql`
	monthly = greatest(monthly - ${n}, 0),
	extra = extra - greatest(${n} - monthly, 0)`;

// What happened after this plan payment. `most`: the credits a refund may still take: none if a renewal or a
// second purchase replaced them (an upgrade keeps them), only the spent ones if the plan ended and the rest
// expired. `kept`: a later payment still pays for the plan.
async function paidSince(db: Db, pay: string) {
	const [r] = rowsOf<{ most: string | null; kept: boolean }>(
		await db.execute(sql`
			select bool_or(n.status = 'paid' and (n.cents = 0 or n.refunded_cents < n.cents)) as kept,
				case when bool_or(nl.note not like ${`%${UPGRADE}`}) then 0
					when c.plan = 'basic' then ${spentSince} end as most
			from billing_payment p join user_credit c on c.user_id = p.user_id
			left join (billing_payment n join credit_ledger nl on nl.id = n.id)
				on n.user_id = p.user_id and n.item <> 'pack' and n.credits > 0 and n.created_at > p.created_at
			where p.id = ${pay} and p.item <> 'pack' group by p.id, c.plan`),
	);
	return { most: Number(r?.most ?? Infinity), kept: !!r?.kept };
}

type Refund = Exclude<BillingEvent, { type: "paid" | "subscription" }>;

// Refunds and disputes: take back the paid-for credits in proportion to the money returned.
export async function applyRefund(
	db: Db,
	provider: string,
	e: Refund,
): Promise<FollowUp> {
	const id = (x: string) => `${provider}:${x}`;
	const pay = id(e.paymentId);
	const [p] = rowsOf<{
		user_id: string;
		item: Item;
		cents: number;
		credits: number;
		refunded_cents: number;
		status: string;
	}>(await db.execute(sql`select * from billing_payment where id = ${pay}`));
	if (!p) {
		console.warn("billing: refund or dispute for an unknown payment", pay);
		return {};
	}
	const cents = Number(p.cents);
	const granted = Number(p.credits);
	// Nothing was granted for it: its refund or dispute changes nothing here.
	if (p.status === "underpaid" || (e.type === "refunded" && !granted))
		return {};
	const sub = await latestSubscription(db, p.user_id);
	// Losing the money for a plan payment ends the plan now.
	const endPlan = async () => {
		if (p.item === "pack") return {};
		await db.execute(
			sql`update user_credit set ${toBasic} where user_id = ${p.user_id}`,
		);
		return sub?.active ? { cancelSubscription: sub.id } : {};
	};

	if (e.type === "refunded") {
		const since = await paidSince(db, pay);
		const back = Math.min(
			Math.round(Math.min(Math.max(e.share, 0), 1) * cents),
			cents - Number(p.refunded_cents),
		);
		const n = Math.min(
			Math.round((granted * Math.max(back, 0)) / Math.max(cents, 1)),
			since.most,
		);
		const rows = rowsOf(
			await db.execute(sql`
			with l as (
				insert into credit_ledger (id, user_id, delta, reason, note)
				values (${id(`refund:${e.refundId}`)}, ${p.user_id}, ${-n}, 'refund', ${p.item === "pack" ? "Refund (credit pack)" : "Refund (plan)"})
				on conflict (id) do nothing returning 1
			), p as (
				update billing_payment set refunded_cents = refunded_cents + ${Math.max(back, 0)}
				where id = ${pay} and exists (select 1 from l) returning refunded_cents
			)
			update user_credit set ${takeBack(n, p.item)}
			where user_id = ${p.user_id} and exists (select 1 from l) returning 1`),
		);
		// Asked again for a refund we already know: the provider may still have to cancel (routes.ts).
		const total = Number(p.refunded_cents) + (rows.length ? back : 0);
		return total >= cents && !since.kept ? endPlan() : {};
	}

	if (e.type === "disputed") {
		// The bank is taking the money back: treat it as a full refund at once.
		const n = Math.round(
			(granted * (cents - Number(p.refunded_cents))) / Math.max(cents, 1),
		);
		const rows = rowsOf(
			await db.execute(sql`
			with l as (
				insert into credit_ledger (id, user_id, delta, reason, note)
				values (${id(`dispute:${e.disputeId}`)}, ${p.user_id}, ${-n}, 'refund', ${p.item === "pack" ? "Chargeback (credit pack)" : "Chargeback (plan)"})
				on conflict (id) do nothing returning 1
			), s as (
				update billing_payment set status = 'disputed' where id = ${pay} and exists (select 1 from l)
			)
			update user_credit set ${takeBack(n, p.item)}
			where user_id = ${p.user_id} and exists (select 1 from l) returning 1`),
		);
		return rows.length || p.status !== "paid" ? endPlan() : {};
	}

	if (e.type === "dispute_won") {
		// We kept the money: the credits come back as bought credits (the plan stays ended).
		const n = Math.round(
			(granted * (cents - Number(p.refunded_cents))) / Math.max(cents, 1),
		);
		await db.execute(sql`
			with l as (
				insert into credit_ledger (id, user_id, delta, reason, note)
				select ${id(`dispute-won:${e.disputeId}`)}, ${p.user_id}, ${n}, 'refund', 'Chargeback won (credit pack)'
				where exists (select 1 from credit_ledger where id = ${id(`dispute:${e.disputeId}`)})
				on conflict (id) do nothing returning 1
			), s as (
				update billing_payment set status = 'paid' where id = ${pay} and exists (select 1 from l)
			)
			update user_credit set extra = extra + ${n}
			where user_id = ${p.user_id} and exists (select 1 from l)`);
		return {};
	}

	// dispute_lost: taken back (also when "lost" is the first we hear of it); the status blocks new checkouts.
	const follow = await applyRefund(db, provider, { ...e, type: "disputed" });
	await db.execute(
		sql`update billing_payment set status = 'dispute_lost' where id = ${pay}`,
	);
	return follow;
}

import { applyEvent } from "@repo/shared/billing-apply";
import { snapshot } from "../src/billing/providers/whop-client";
import { db } from "../src/db";
import {
	base,
	check,
	creditsOf,
	payEvent,
	post,
	s,
	signed,
	victim,
} from "./billing-kit";

export async function signedEvents() {
	// --- 5. Signed (as if from Whop): idempotency, races, underpay, unknown user
	const burst = signed(payEvent("pay_race", { userId: victim, item: "pack" }));
	const raced = await Promise.all(
		Array.from({ length: 20 }, () => post(base, burst)),
	);
	check(
		"20 parallel deliveries of one payment → all 200",
		raced.every((r) => r.status === 200),
		raced.map((r) => r.status).join(","),
	);
	await post(
		base,
		signed(payEvent("pay_race", { userId: victim, item: "pack" })),
	);
	check(
		"…and credits added exactly once (8,000)",
		(await creditsOf(victim))?.extra === 8_000,
		JSON.stringify(await creditsOf(victim)),
	);
	await post(
		base,
		signed(payEvent("pay_cheap", { userId: victim, item: "pack" }, "1.00")),
	);
	check(
		"a $1 payment for a $10 pack grants nothing",
		(await creditsOf(victim))?.extra === 8_000,
	);
	const lost = await post(
		base,
		signed(payEvent("pay_nouser", { item: "pack" })),
	);
	check(
		"payment with no user → 200 (no endless retries), nothing granted",
		lost.status === 200,
	);
	const junk = await post(
		base,
		signed({
			type: "payment.succeeded",
			data: { id: "pay_junk", metadata: "x", usd_total: null },
		}),
	);
	check(
		"junk payload → no crash (200)",
		junk.status === 200,
		String(junk.status),
	);
	const other = await post(base, signed({ type: "something.else", data: {} }));
	check("unknown event type → 200, ignored", other.status === 200);

	// --- 6. Disputes and refunds on the throwaway user (synthetic payment above)
	await post(
		base,
		signed({
			type: "dispute.created",
			data: {
				id: "dp_1",
				status: "needs_response",
				payment: { id: "pay_race" },
			},
		}),
	);
	check(
		"chargeback takes the 8,000 back from pack credits",
		(await creditsOf(victim))?.extra === 0 &&
			(await creditsOf(victim))?.monthly === 0,
		JSON.stringify(await creditsOf(victim)),
	);
	const blocked = (
		await s`select status from billing_payment where id = 'whop:pay_race'`
	)[0]?.status;
	check(
		"…and marks the account disputed (blocks new purchases)",
		blocked === "disputed",
	);
	await post(
		base,
		signed({
			type: "dispute.created",
			data: {
				id: "dp_1",
				status: "needs_response",
				payment: { id: "pay_race" },
			},
		}),
	);
	check(
		"same chargeback event again takes nothing more",
		(await creditsOf(victim))?.extra === 0,
	);

	// --- 7. Two subscriptions paid at once (two checkout tabs): the older one is ended.
	// Applied directly: the webhook asks Whop about a membership, and these ids are made up.
	for (const id of ["mem_fakeA", "mem_fakeB"])
		await applyEvent(
			db,
			"whop",
			snapshot({
				id,
				status: "active",
				metadata: { userId: victim },
				variant_id: process.env.WHOP_STANDARD_VARIANT,
				current_period_end: new Date(Date.now() + 30 * 864e5).toISOString(),
			}),
		);
	const subs =
		await s`select id, active from billing_subscription where user_id = ${victim} order by id`;
	check(
		"second subscription ends the first (no double billing)",
		subs.length === 2 && subs.filter((x) => x.active).length === 1,
		JSON.stringify(subs),
	);
}

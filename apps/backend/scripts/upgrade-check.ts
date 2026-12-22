import {
	check,
	credit,
	pay,
	results,
	s,
	send,
	user,
	wipeUser,
} from "./upgrade-kit";

try {
	await s`insert into user_credit (user_id, plan, monthly, extra, period_end)
		values (${user}, 'standard', 15000, 0, now() + interval '20 days')`;

	const full = `pay_zzfull${crypto.randomUUID().slice(0, 8)}`;
	const r1 = await send(pay(full, "50.00"));
	const c1 = await credit();
	check(
		"F1 full-price upgrade: Premium with 70,000 + 15,000 left",
		r1.status === 200 && c1.plan === "premium" && c1.monthly === 85_000,
		`${r1.status} ${JSON.stringify(c1)}`,
	);
	check(
		"G2 the upgrade's total is 85,000",
		c1.granted === 85_000,
		`${r1.status} ${JSON.stringify(c1)}`,
	);

	const low = `pay_zzlow${crypto.randomUUID().slice(0, 8)}`;
	const r2 = await send(pay(low, "30.10"));
	const [p2] =
		await s`select status, credits from billing_payment where id = ${`whop:${low}`}`;
	const c2 = await credit();
	check(
		"F2 underpaid upgrade recorded, credits unchanged",
		r2.status === 200 &&
			p2?.status === "underpaid" &&
			Number(p2?.credits) === 0 &&
			JSON.stringify(c2) === JSON.stringify(c1),
		`${r2.status} ${JSON.stringify(p2)} ${JSON.stringify(c2)}`,
	);

	// F3: the refund handler reads the payment from Whop, so apply the refund rule directly.
	const { applyEvent } = await import("@repo/shared/billing-apply");
	const { db } = await import("../src/db");
	await applyEvent(db, "whop", {
		type: "refunded",
		refundId: `re_zz${crypto.randomUUID().slice(0, 8)}`,
		paymentId: low,
		share: 1,
	});
	const c3 = await credit();
	check(
		"F3 refund of the underpaid payment changes nothing",
		JSON.stringify(c3) === JSON.stringify(c1),
		JSON.stringify(c3),
	);

	// G1: a second throwaway user on Standard whose subscription ends.
	const ender = `${user}-end`;
	await s`insert into user_credit (user_id, plan, monthly, granted, extra, period_end)
		values (${ender}, 'standard', 20000, 25000, 0, now() + interval '1 day')`;
	const r4 = await send({
		type: "membership.deactivated",
		data: {
			id: `mem_zzend${crypto.randomUUID().slice(0, 8)}`,
			status: "canceled",
			metadata: { userId: ender, item: "standard" },
			variant_id: process.env.WHOP_STANDARD_VARIANT,
			cancel_at_period_end: false,
			current_period_end: new Date().toISOString(),
		},
	});
	const [c4] =
		await s`select plan, monthly, granted from user_credit where user_id = ${ender}`;
	check(
		"G1 ended plan: Basic with 1,000 left of 1,000",
		r4.status === 200 &&
			c4.plan === "basic" &&
			c4.monthly === 1000 &&
			c4.granted === 1000,
		`${r4.status} ${JSON.stringify(c4)}`,
	);
	await s`delete from billing_subscription where user_id = ${ender}`;
	await s`delete from user_credit where user_id = ${ender}`;

	// G3: Whop's real order for an upgrade.
	const racer = `${user}-race`;
	const oldMem = `mem_zzstd${crypto.randomUUID().slice(0, 8)}`;
	const newMem = `mem_zzprm${crypto.randomUUID().slice(0, 8)}`;
	await s`insert into user_credit (user_id, plan, monthly, granted, extra, period_end)
		values (${racer}, 'standard', 24775, 25000, 0, now() + interval '29 days')`;
	await s`insert into billing_subscription (id, user_id, plan, active, cancel_at_period_end, period_end, updated_at)
		values (${`whop:${oldMem}`}, ${racer}, 'standard', true, false, now() + interval '29 days', now())`;
	const mem = (id: string, status: string, variant: unknown, item: string) => ({
		id,
		status,
		metadata: { userId: racer, item, upgrade: true },
		variant_id: variant,
		cancel_at_period_end: false,
		current_period_end: new Date(Date.now() + 30 * 864e5).toISOString(),
	});
	const a1 = await send({
		type: "membership.activated",
		data: mem(newMem, "active", process.env.WHOP_PREMIUM_VARIANT, "premium"),
	});
	const a2 = await send({
		type: "membership.deactivated",
		data: mem(
			oldMem,
			"canceled",
			process.env.WHOP_STANDARD_VARIANT,
			"standard",
		),
	});
	const a3 = await send({
		type: "payment.succeeded",
		data: {
			id: `pay_zzrace${crypto.randomUUID().slice(0, 8)}`,
			metadata: { userId: racer, item: "premium", upgrade: true },
			variant_id: process.env.WHOP_PREMIUM_VARIANT,
			billing_reason: "subscription_create",
			usd_total: { amount: "50.00" },
			total: { amount: "50.00" },
			membership_id: null,
		},
	});
	const [c5] =
		await s`select plan, monthly, granted from user_credit where user_id = ${racer}`;
	check(
		"G3 Whop's order (new active, old ended, paid): Premium with 94,775 of 94,775",
		[a1.status, a2.status, a3.status].every((x) => x === 200) &&
			c5.plan === "premium" &&
			c5.monthly === 94_775 &&
			c5.granted === 94_775,
		`${a1.status},${a2.status},${a3.status} ${JSON.stringify(c5)}`,
	);
	await wipeUser(racer);
} finally {
	await wipeUser(user);
}
for (const [n, ok, info] of results)
	console.log(ok ? "PASS" : "FAIL", n, ok ? "" : `→ ${info}`);
console.log(`${results.filter((r) => r[1]).length}/${results.length}`);

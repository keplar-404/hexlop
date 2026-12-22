// Full-price upgrade check: signed webhooks to a running local backend, for a throwaway user (deleted
// after). Run from apps/backend: bun scripts/upgrade-check.ts [http://localhost:8787]. Prints no secrets.
// Expected (written before the first run): F1 an upgrade paid at the full $50 by a Standard user with
// 15,000 credits left gives Premium with 85,000; F2 an upgrade paid below the price ($30.10) is recorded
// "underpaid" and credits don't change; F3 refunding that underpaid payment changes nothing.
// Added later (also written before its first run): G1 a Standard subscription with 20,000 left that ends
// moves the user to Basic with 1,000 left and 1,000 total; G2 the F1 upgrade's total is 85,000.
// Added after the 2026-12-21 sandbox run found the race (written before its first run): G3 a Standard user
// with 24,775 left, events in Whop's real order (Premium active, Standard ended, upgrade paid), ends on
// Premium with 94,775 left of 94,775.
import { neon } from "@neondatabase/serverless";
import { Webhook } from "standardwebhooks";

const API = process.argv[2] ?? "http://localhost:8787";
const s = neon(process.env.DATABASE_URL!);
const hook = new Webhook(
	btoa(
		String.fromCharCode(
			...new TextEncoder().encode(process.env.WHOP_WEBHOOK_SECRET!),
		),
	),
);
const send = (body: object) => {
	const payload = JSON.stringify(body);
	const id = `msg_${crypto.randomUUID()}`;
	const at = new Date();
	return fetch(`${API}/api/billing/webhook`, {
		method: "POST",
		body: payload,
		headers: {
			"webhook-id": id,
			"webhook-timestamp": String(Math.floor(at.getTime() / 1000)),
			"webhook-signature": hook.sign(id, at, payload),
			"content-type": "application/json",
		},
	});
};
const results: [string, boolean, string][] = [];
const check = (n: string, ok: boolean, info = "") =>
	results.push([n, ok, info]);

const user = `zz-upgrade-${crypto.randomUUID()}`;
const pay = (id: string, usd: string) => ({
	type: "payment.succeeded",
	data: {
		id,
		metadata: { userId: user, item: "premium", upgrade: true },
		variant_id: process.env.WHOP_PREMIUM_VARIANT,
		billing_reason: "subscription_create",
		usd_total: { amount: usd },
		total: { amount: usd },
		membership_id: null,
	},
});
const credit = async () =>
	(
		await s`select plan, monthly, granted, extra from user_credit where user_id = ${user}`
	)[0];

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
	await s`delete from credit_ledger where user_id = ${racer}`;
	await s`delete from billing_payment where user_id = ${racer}`;
	await s`delete from billing_subscription where user_id = ${racer}`;
	await s`delete from user_credit where user_id = ${racer}`;
} finally {
	await s`delete from credit_ledger where user_id = ${user}`;
	await s`delete from billing_payment where user_id = ${user}`;
	await s`delete from billing_subscription where user_id = ${user}`;
	await s`delete from user_credit where user_id = ${user}`;
}
for (const [n, ok, info] of results)
	console.log(ok ? "PASS" : "FAIL", n, ok ? "" : `→ ${info}`);
console.log(`${results.filter((r) => r[1]).length}/${results.length}`);

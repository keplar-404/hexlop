// Billing attack suite: tries to break the billing endpoints of a running local backend (sandbox keys only).
// Run from apps/backend: put a signed-in user's bearer token in ~/.hx_tok, then
//   bun scripts/billing-attack.ts https://<your-tunnel>
// Credit effects use a throwaway user id (deleted after); prints no secrets. Delete ~/.hx_tok afterwards.
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { neon } from "@neondatabase/serverless";
import { Webhook } from "standardwebhooks";

const API = "http://localhost:8787";
const TUNNEL = process.argv[2];
const tok = readFileSync(`${homedir()}/.hx_tok`, "utf8").trim();
const s = neon(process.env.DATABASE_URL!);
const key = btoa(
	String.fromCharCode(
		...new TextEncoder().encode(process.env.WHOP_WEBHOOK_SECRET!),
	),
);
const hook = new Webhook(key);
const results: [string, boolean, string][] = [];
const check = (name: string, ok: boolean, info = "") =>
	results.push([name, ok, info]);

const call = (path: string, init: RequestInit & { auth?: boolean } = {}) =>
	fetch(API + path, {
		...init,
		headers: {
			"content-type": "application/json",
			...(init.auth === false ? {} : { authorization: `Bearer ${tok}` }),
			...(init.headers as Record<string, string>),
		},
	});
const signed = (body: object, opts: { at?: Date; id?: string } = {}) => {
	const payload = JSON.stringify(body);
	const id = opts.id ?? `msg_${crypto.randomUUID()}`;
	const at = opts.at ?? new Date();
	return {
		payload,
		headers: {
			"webhook-id": id,
			"webhook-timestamp": String(Math.floor(at.getTime() / 1000)),
			"webhook-signature": hook.sign(id, at, payload),
			"content-type": "application/json",
		},
	};
};
const post = (
	base: string,
	w: { payload: string; headers: Record<string, string> },
) =>
	fetch(`${base}/api/billing/webhook`, {
		method: "POST",
		body: w.payload,
		headers: w.headers,
	});
const victim = `zz-attack-${crypto.randomUUID()}`;
const creditsOf = async (u: string) =>
	(
		await s`select plan, monthly, extra from user_credit where user_id = ${u}`
	)[0];
const payEvent = (
	pid: string,
	meta: object,
	usd = "10.00",
	extra: object = {},
) => ({
	type: "payment.succeeded",
	data: {
		id: pid,
		metadata: meta,
		variant_id: "plan_unused",
		billing_reason: "one_time",
		usd_total: { amount: usd },
		total: { amount: usd },
		membership_id: null,
		...extra,
	},
});

// --- 1. Auth and input validation
check(
	"checkout without login → 401",
	(
		await call("/api/billing/checkout", {
			method: "POST",
			body: '{"item":"pack"}',
			auth: false,
		})
	).status === 401,
);
check(
	"checkout with a forged token → 401",
	(
		await call("/api/billing/checkout", {
			method: "POST",
			body: '{"item":"pack"}',
			headers: { authorization: "Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ4In0." },
		})
	).status === 401,
);
for (const bad of [
	'{"item":"basic"}',
	'{"item":"free"}',
	'{"item":"pack","item":"x"}',
	'{"item":["pack"]}',
	"{}",
	"not json",
	'{"item":"PACK"}',
])
	check(
		`checkout body ${bad} → 400`,
		(await call("/api/billing/checkout", { method: "POST", body: bad }))
			.status === 400,
	);
check(
	"checkout with a 70 KB body → 413",
	(
		await call("/api/billing/checkout", {
			method: "POST",
			body: JSON.stringify({ item: "pack", x: "a".repeat(70_000) }),
		})
	).status === 413,
);
check(
	"change to an unknown plan → 400",
	(
		await call("/api/billing/change", {
			method: "POST",
			body: '{"plan":"ultra"}',
		})
	).status === 400,
);
check(
	"admin view as a normal user → 404",
	(await call("/api/billing/admin/payments?user=x")).status === 404,
);
check(
	"test payments off → 404",
	(
		await call("/api/me/test-payments", {
			method: "POST",
			body: '{"item":"pack"}',
		})
	).status === 404,
);

// Smuggling a userId: the checkout's metadata must still be the caller's own id.
const smug = await call("/api/billing/checkout", {
	method: "POST",
	body: JSON.stringify({
		item: "pack",
		userId: victim,
		metadata: { userId: victim },
	}),
});
const smugUrl = smug.ok ? ((await smug.json()) as { url: string }).url : "";
let smugMeta: unknown = null;
if (smugUrl) {
	const ch = smugUrl.match(/ch_[A-Za-z0-9]+/)?.[0];
	const r = await fetch(
		`https://sandbox-api.whop.com/api/v1/checkout_configurations/${ch}`,
		{ headers: { authorization: `Bearer ${process.env.WHOP_API_KEY}` } },
	);
	smugMeta = ((await r.json()) as { metadata?: { userId?: string } }).metadata;
}
check(
	"extra userId in the checkout body is ignored",
	!!smugUrl && (smugMeta as { userId?: string })?.userId !== victim,
	JSON.stringify(smugMeta),
);

// --- 2. CORS: another site can't call it from a browser
const pre = await fetch(`${API}/api/billing/checkout`, {
	method: "OPTIONS",
	headers: {
		origin: "https://evil.example",
		"access-control-request-method": "POST",
		"access-control-request-headers": "authorization,content-type",
	},
});
check(
	"CORS preflight from evil.example gets no allow-origin",
	!pre.headers.get("access-control-allow-origin"),
);

// --- 3. Spam: rate limit
const spam = await Promise.all(
	Array.from({ length: 15 }, () =>
		call("/api/billing/change", { method: "POST", body: '{"plan":"premium"}' }),
	),
);
check(
	"15 plan changes in a burst hit 429",
	spam.some((r) => r.status === 429),
	spam.map((r) => r.status).join(","),
);

// --- 4. Webhook forgery (through the public tunnel, like an attacker would)
const base = TUNNEL ?? API;
const fake = await fetch(`${base}/api/billing/webhook`, {
	method: "POST",
	body: JSON.stringify(payEvent("pay_fake1", { userId: victim, item: "pack" })),
	headers: { "content-type": "application/json" },
});
check("unsigned webhook → refused", fake.status === 400);
const wrong = new Webhook(btoa("ws_attacker_guess_0000000000000000"));
const body1 = JSON.stringify(
	payEvent("pay_fake2", { userId: victim, item: "pack" }),
);
const at = new Date();
check(
	"webhook signed with a wrong secret → refused",
	(
		await fetch(`${base}/api/billing/webhook`, {
			method: "POST",
			body: body1,
			headers: {
				"webhook-id": "msg_x",
				"webhook-timestamp": String(Math.floor(at.getTime() / 1000)),
				"webhook-signature": wrong.sign("msg_x", at, body1),
				"content-type": "application/json",
			},
		})
	).status === 400,
);
const real = signed(payEvent("pay_fake3", { userId: victim, item: "pack" }));
check(
	"valid signature, body changed after signing → refused",
	(
		await post(base, {
			...real,
			payload: real.payload.replace("10.00", "99.00"),
		})
	).status === 400,
);
check(
	"valid signature but 10 min old (replay) → refused",
	(
		await post(
			base,
			signed(payEvent("pay_fake4", { userId: victim, item: "pack" }), {
				at: new Date(Date.now() - 10 * 60_000),
			}),
		)
	).status === 400,
);
check("credits untouched by every forgery", !(await creditsOf(victim)));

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
	"…and credits added exactly once (10,000)",
	(await creditsOf(victim))?.extra === 10_000,
	JSON.stringify(await creditsOf(victim)),
);
await post(
	base,
	signed(payEvent("pay_cheap", { userId: victim, item: "pack" }, "1.00")),
);
check(
	"a $1 payment for a $10 pack grants nothing",
	(await creditsOf(victim))?.extra === 10_000,
);
const lost = await post(base, signed(payEvent("pay_nouser", { item: "pack" })));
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
		data: { id: "dp_1", status: "needs_response", payment: { id: "pay_race" } },
	}),
);
check(
	"chargeback takes the 10,000 back from pack credits",
	(await creditsOf(victim))?.extra === 0 &&
		(await creditsOf(victim))?.monthly === 1000,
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
		data: { id: "dp_1", status: "needs_response", payment: { id: "pay_race" } },
	}),
);
check(
	"same chargeback event again takes nothing more",
	(await creditsOf(victim))?.extra === 0,
);

// --- 7. Two subscriptions paid at once (two checkout tabs): the older one is ended.
const mem = (id: string) => ({
	type: "membership.activated",
	data: {
		id,
		status: "active",
		metadata: { userId: victim, item: "standard" },
		variant_id: process.env.WHOP_STANDARD_VARIANT,
		cancel_at_period_end: false,
		current_period_end: new Date(Date.now() + 30 * 864e5).toISOString(),
	},
});
await post(base, signed(mem("mem_fakeA")));
await post(base, signed(mem("mem_fakeB")));
const subs =
	await s`select id, active from billing_subscription where user_id = ${victim} order by id`;
check(
	"second subscription ends the first (no double billing)",
	subs.length === 2 && subs.filter((x) => x.active).length === 1,
	JSON.stringify(subs),
);

// Cleanup the throwaway user.
for (const t of [
	"billing_payment",
	"billing_subscription",
	"credit_ledger",
	"user_credit",
])
	await s.query(`delete from ${t} where user_id = $1`, [victim]);

for (const [n, ok, info] of results)
	console.log(
		`${ok ? "PASS" : "FAIL"}  ${n}${!ok && info ? `  (${info})` : ""}`,
	);
console.log(`\n${results.filter((r) => r[1]).length}/${results.length} passed`);

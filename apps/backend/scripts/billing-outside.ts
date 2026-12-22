import { Webhook } from "standardwebhooks";
import {
	API,
	base,
	call,
	check,
	creditsOf,
	payEvent,
	post,
	signed,
	victim,
} from "./billing-kit";

export async function corsSpamForgery() {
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
			call("/api/billing/change", {
				method: "POST",
				body: '{"plan":"premium"}',
			}),
		),
	);
	check(
		"15 plan changes in a burst hit 429",
		spam.some((r) => r.status === 429),
		spam.map((r) => r.status).join(","),
	);

	// --- 4. Webhook forgery (through the public tunnel, like an attacker would)
	const fake = await fetch(`${base}/api/billing/webhook`, {
		method: "POST",
		body: JSON.stringify(
			payEvent("pay_fake1", { userId: victim, item: "pack" }),
		),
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
}

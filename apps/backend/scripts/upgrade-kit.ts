import { neon } from "@neondatabase/serverless";
import { Webhook } from "standardwebhooks";

const API = process.argv[2] ?? "http://localhost:8787";

export const s = neon(process.env.DATABASE_URL!);

const hook = new Webhook(
	btoa(
		String.fromCharCode(
			...new TextEncoder().encode(process.env.WHOP_WEBHOOK_SECRET!),
		),
	),
);

export const send = (body: object) => {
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

export const results: [string, boolean, string][] = [];

export const check = (n: string, ok: boolean, info = "") =>
	results.push([n, ok, info]);

export const user = `zz-upgrade-${crypto.randomUUID()}`;

export const pay = (id: string, usd: string) => ({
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

export const credit = async () =>
	(
		await s`select plan, monthly, granted, extra from user_credit where user_id = ${user}`
	)[0];

// Removes a throwaway user's billing rows.
export const wipeUser = async (u: string) => {
	await s`delete from credit_ledger where user_id = ${u}`;
	await s`delete from billing_payment where user_id = ${u}`;
	await s`delete from billing_subscription where user_id = ${u}`;
	await s`delete from user_credit where user_id = ${u}`;
};

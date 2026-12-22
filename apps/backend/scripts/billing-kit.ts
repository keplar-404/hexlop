import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { neon } from "@neondatabase/serverless";
import { Webhook } from "standardwebhooks";

export const API = "http://localhost:8787";
export const TUNNEL = process.argv[2];
export const tok = readFileSync(`${homedir()}/.hx_tok`, "utf8").trim();
export const s = neon(process.env.DATABASE_URL!);
export const key = btoa(
	String.fromCharCode(
		...new TextEncoder().encode(process.env.WHOP_WEBHOOK_SECRET!),
	),
);
export const hook = new Webhook(key);
export const results: [string, boolean, string][] = [];
export const check = (name: string, ok: boolean, info = "") =>
	results.push([name, ok, info]);

export const call = (
	path: string,
	init: RequestInit & { auth?: boolean } = {},
) =>
	fetch(API + path, {
		...init,
		headers: {
			"content-type": "application/json",
			...(init.auth === false ? {} : { authorization: `Bearer ${tok}` }),
			...(init.headers as Record<string, string>),
		},
	});
export const signed = (body: object, opts: { at?: Date; id?: string } = {}) => {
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
export const post = (
	base: string,
	w: { payload: string; headers: Record<string, string> },
) =>
	fetch(`${base}/api/billing/webhook`, {
		method: "POST",
		body: w.payload,
		headers: w.headers,
	});
export const victim = `zz-attack-${crypto.randomUUID()}`;
export const creditsOf = async (u: string) =>
	(
		await s`select plan, monthly, extra from user_credit where user_id = ${u}`
	)[0];
export const payEvent = (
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
export const base = TUNNEL ?? API;

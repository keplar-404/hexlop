import { createHmac, timingSafeEqual } from "node:crypto";

// MeetStream sends the bot into the meeting and carries the sound; what it says is ours (../voice).
// The other address is only for tests against a stand-in.
const API =
	process.env.MEETSTREAM_API_URL || "https://api.meetstream.ai/api/v1";

// $0.35 an hour, the wait to be let in included (2026-12-26).
export const USD_PER_HOUR = 0.35;

export async function meetstream<T>(
	path: string,
	init: { body?: unknown; once?: string } = {},
): Promise<T> {
	const send = () =>
		fetch(`${API}/bots/${path}`, {
			method: init.body ? "POST" : "GET",
			headers: {
				authorization: `Token ${process.env.MEETSTREAM_API_KEY}`,
				"content-type": "application/json",
				...(init.once ? { "idempotency-key": init.once } : {}),
			},
			body: init.body ? JSON.stringify(init.body) : undefined,
			signal: AbortSignal.timeout(30_000),
		});
	let res = await send().catch((e) => {
		if (!init.once) throw e;
	});
	// No clear answer, but the bot may have been made, and nobody could call it back: with the same key
	// this returns that bot instead of a second one.
	if (!res || (init.once && res.status >= 500 && res.status !== 507))
		res = await send();
	// 507: this meeting's bot was made already; the answer is that bot.
	if (!res.ok && res.status !== 507)
		throw new Error(`MeetStream ${res.status}: ${await res.text()}`);
	return (await res.json()) as T;
}

export const botPath = (botId: string, action: string) =>
	`${encodeURIComponent(botId)}/${action}`;

const sign = (id: string) =>
	createHmac("sha256", process.env.MEETSTREAM_API_KEY ?? "")
		.update(`meeting:${id}`)
		.digest("base64url");

// MeetStream sends no login with its sound and events: the secret is in the address it gets from us.
export const keyOf = (id: string) => `${id}.${sign(id)}`;

export function idOfKey(key = "") {
	const [id, given = ""] = key.split(".");
	if (!process.env.MEETSTREAM_API_KEY) return null;
	const [a, b] = [Buffer.from(sign(id)), Buffer.from(given)];
	return a.length === b.length && timingSafeEqual(a, b) ? id : null;
}

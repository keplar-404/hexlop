import { createHmac, timingSafeEqual } from "node:crypto";

const MAX_AGE_S = 5 * 60;

// Slack's signature over the time and the raw body. An old one is refused: a copied request can't be replayed.
export function fromSlackApp(headers: Headers, body: string, now = Date.now()) {
	const secret = process.env.SLACK_SIGNING_SECRET;
	const at = headers.get("x-slack-request-timestamp") ?? "";
	const sent = Buffer.from(headers.get("x-slack-signature") ?? "");
	if (!secret || !(Math.abs(now / 1000 - Number(at || Number.NaN)) < MAX_AGE_S))
		return false;
	const right = Buffer.from(
		`v0=${createHmac("sha256", secret).update(`v0:${at}:${body}`).digest("hex")}`,
	);
	return sent.length === right.length && timingSafeEqual(sent, right);
}

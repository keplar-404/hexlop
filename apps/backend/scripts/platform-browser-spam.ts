import { API, ME, req, s, st, T } from "./platform-kit";

export async function browserAndSpamChecks() {
	// ---------- D. Browser-side attacks: CORS and WebSocket hijacking
	const pre = await fetch(`${API}/api/chats`, {
		method: "OPTIONS",
		headers: {
			origin: "https://evil.example",
			"access-control-request-method": "POST",
			"access-control-request-headers": "authorization",
		},
	});
	T(
		"Browser",
		"CORS preflight from evil.example",
		"no Access-Control-Allow-Origin",
		pre.headers.get("access-control-allow-origin") ?? "none",
		!pre.headers.get("access-control-allow-origin"),
	);
	const ws = await st(
		fetch(`${API}/api/terminal`, {
			headers: {
				origin: "https://evil.example",
				upgrade: "websocket",
				connection: "Upgrade",
				"sec-websocket-key": "dGhlIHNhbXBsZSBub25jZQ==",
				"sec-websocket-version": "13",
			},
		}),
	);
	T(
		"Browser",
		"terminal WebSocket from evil.example",
		"403",
		String(ws),
		ws === 403,
	);

	// ---------- E. Spam and throttling
	const burst = await Promise.all(
		Array.from({ length: 70 }, () =>
			st(
				req("/api/chats", {
					method: "POST",
					body: JSON.stringify({ title: "zz-spam" }),
				}),
			),
		),
	);
	const made = burst.filter((x) => x === 201).length;
	const limited = burst.filter((x) => x === 429).length;
	await s`delete from chat where user_id = ${ME} and title = ${"zz-spam"}`;
	T(
		"Spam",
		"70 chat creations at once",
		"at most 60 succeed, the rest 429",
		`${made} created, ${limited} × 429`,
		made <= 60 && limited >= 10,
	);
	const reads = await Promise.all(
		Array.from({ length: 260 }, () => st(req("/api/me/usage"))),
	);
	T(
		"Spam",
		"260 reads at once",
		"some 429 after 240",
		`${reads.filter((x) => x === 429).length} × 429`,
		reads.some((x) => x === 429),
	);
	// (A static "no cap in code" line stood here in the first run; the live 500-chat check in F replaces it.)

	// The burst above used up this minute's writes: wait, or F's checks only see 429.
	await new Promise((r) => setTimeout(r, 61_000));
}

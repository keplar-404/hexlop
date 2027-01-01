import { RAND, req, st, T, tok } from "./platform-kit";

export async function authChecks() {
	// ---------- A. Authentication: every route refuses missing and tampered tokens
	const ROUTES: [string, string][] = [
		["GET", "/api/chats"],
		["POST", "/api/chats"],
		["GET", `/api/chats/${RAND}`],
		["PATCH", `/api/chats/${RAND}`],
		["DELETE", `/api/chats/${RAND}`],
		["POST", `/api/chats/${RAND}/clear`],
		["GET", "/api/me/computer"],
		["GET", "/api/me/computer/status"],
		["POST", "/api/me/computer/pause"],
		["POST", "/api/files/upload"],
		["GET", "/api/files?key=x"],
		["GET", `/api/files/list?chatId=${RAND}`],
		["DELETE", "/api/files"],
		["GET", "/api/me/skills"],
		["POST", "/api/me/skills"],
		["GET", "/api/me/mcp"],
		["POST", "/api/me/mcp"],
		["GET", "/api/me/providers"],
		["PUT", "/api/me/providers/x"],
		["GET", "/api/routines"],
		["POST", "/api/routines"],
		["GET", "/api/groups"],
		["POST", "/api/groups"],
		["GET", "/api/me/avatars"],
		["POST", "/api/me/avatars"],
		["GET", "/api/me/usage"],
		["GET", "/api/billing"],
		["POST", "/api/billing/checkout"],
		["POST", "/api/billing/change"],
		["GET", "/api/me/memory"],
		["PUT", "/api/me/memory"],
		["GET", "/api/me/business"],
		["PUT", "/api/me/business"],
		["GET", "/api/me/apps/all"],
		["POST", "/api/transcribe"],
		["GET", "/api/routine-triggers/types?app=gmail"],
	];
	const tampered = `${tok.slice(0, -4)}${tok.slice(-4) === "AAAA" ? "BBBB" : "AAAA"}`;
	const alg = `${btoa(JSON.stringify({ alg: "none" })).replace(/=/g, "")}.${tok.split(".")[1]}.`;
	for (const [m, p] of ROUTES) {
		const a = await st(
			req(p, { method: m, token: null, body: m === "GET" ? undefined : "{}" }),
		);
		const b = await st(
			req(p, {
				method: m,
				token: tampered,
				body: m === "GET" ? undefined : "{}",
			}),
		);
		const c = await st(
			req(p, { method: m, token: alg, body: m === "GET" ? undefined : "{}" }),
		);
		T(
			"Auth",
			`${m} ${p.split("?")[0]}: no token / tampered / alg=none`,
			"401 / 401 / 401",
			`${a} / ${b} / ${c}`,
			a === 401 && b === 401 && c === 401,
		);
	}
}

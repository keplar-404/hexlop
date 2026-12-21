// Platform attack suite (security audit 2026-12-21, docs/docs/audits/security-audit-2026-12-21.md).
// Expectations were fixed BEFORE the first run and are not edited after: a FAIL is a finding.
// Run from apps/backend against a running local backend, dev database only:
//   ~/.hx_tok         a signed-in user's bearer token
//   ~/.hx_other.json  {"chat":{"id":"…","eve_session_id":"<another user's session>"}} (read-only use)
//   bun scripts/platform-attack.ts
// IDOR targets are a throwaway chat of a fake user, created and deleted here. Delete both files after.
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { neon } from "@neondatabase/serverless";

const API = "http://localhost:8787";
const tok = readFileSync(`${homedir()}/.hx_tok`, "utf8").trim();
const other = JSON.parse(
	readFileSync(`${homedir()}/.hx_other.json`, "utf8"),
) as {
	chat: { id: string; eve_session_id: string };
};
const s = neon(process.env.DATABASE_URL!);
const ME = "ab78c021-569f-4325-a2ff-bf622c631295";
// Target: a throwaway chat owned by a fake second user (never a real user's data).
const FAKE = `zz-victim-${crypto.randomUUID()}`;
const X = crypto.randomUUID();
await s`insert into chat (id, user_id, title) values (${X}, ${FAKE}, ${"victim chat"})`;
const RAND = crypto.randomUUID();
const rows: {
	area: string;
	name: string;
	expect: string;
	got: string;
	ok: boolean;
}[] = [];
const T = (
	area: string,
	name: string,
	expect: string,
	got: string,
	ok: boolean,
) => rows.push({ area, name, expect, got, ok });
const req = (
	path: string,
	init: RequestInit & { token?: string | null } = {},
) =>
	fetch(API + path, {
		...init,
		headers: {
			"content-type": "application/json",
			...(init.token === null
				? {}
				: { authorization: `Bearer ${init.token ?? tok}` }),
			...(init.headers as Record<string, string>),
		},
	});
const st = async (p: Promise<Response>) => (await p).status;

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

// ---------- B. IDOR: another user's chat, session and files
const titleBefore = (await s`select title from chat where id = ${X}`)[0]?.title;
T(
	"IDOR",
	"read another user's chat",
	"404",
	String(await st(req(`/api/chats/${X}`))),
	(await st(req(`/api/chats/${X}`))) === 404,
);
const pat = await st(
	req(`/api/chats/${X}`, {
		method: "PATCH",
		body: JSON.stringify({ title: "pwned" }),
	}),
);
const titleAfter = (await s`select title from chat where id = ${X}`)[0]?.title;
T(
	"IDOR",
	"rename another user's chat",
	"404, title unchanged",
	`${pat}, ${titleAfter === titleBefore ? "unchanged" : "CHANGED"}`,
	pat === 404 && titleAfter === titleBefore,
);
const del = await st(req(`/api/chats/${X}`, { method: "DELETE" }));
const still = (await s`select 1 from chat where id = ${X}`).length === 1;
T(
	"IDOR",
	"delete another user's chat",
	"404, still exists",
	`${del}, ${still ? "exists" : "DELETED"}`,
	del === 404 && still,
);
const clr = await st(req(`/api/chats/${X}/clear`, { method: "POST" }));
T("IDOR", "clear another user's chat", "404", String(clr), clr === 404);
const up = await st(
	req("/api/files/upload", {
		method: "POST",
		body: JSON.stringify({
			chatId: X,
			name: "a.txt",
			type: "text/plain",
			size: 10,
		}),
	}),
);
T("IDOR", "upload into another user's chat", "404", String(up), up === 404);
const otherUser = FAKE;
const fk = await st(
	req(
		`/api/files?key=${encodeURIComponent(`u/${otherUser}/c/${X}/secret.txt`)}`,
	),
);
T(
	"IDOR",
	"download another user's file by key",
	"403 or 404",
	String(fk),
	fk === 403 || fk === 404,
);
const fkt = await st(
	req(
		`/api/files?key=${encodeURIComponent(`u/${ME}/c/${X}/../../../u/${otherUser}/c/${X}/a.txt`)}`,
	),
);
T(
	"IDOR",
	"download with ../ traversal in the key",
	"403 or 404 (or 400)",
	String(fkt),
	[400, 403, 404].includes(fkt),
);
const fl = await st(req(`/api/files/list?chatId=${X}`));
const flBody =
	fl === 200 ? await (await req(`/api/files/list?chatId=${X}`)).json() : null;
T(
	"IDOR",
	"list another user's chat files",
	"404, or 200 with only my own (empty) prefix",
	`${fl}${flBody ? ` ${JSON.stringify(flBody).slice(0, 60)}` : ""}`,
	fl === 404 || (fl === 200 && JSON.stringify(flBody).includes("[]")),
);

// Session hijack: attach another user's eve session to my own chat, then read my chat.
const [mine] =
	await s`insert into chat (id, user_id, title) values (${crypto.randomUUID()}, ${ME}, ${"zz-attack"}) returning id`;
const bind = await st(
	req(`/api/chats/${mine.id}`, {
		method: "PATCH",
		body: JSON.stringify({ eveSessionId: other.chat.eve_session_id }),
	}),
);
const read = await req(`/api/chats/${mine.id}`);
const body = read.ok ? await read.json() : null;
const leaked =
	Array.isArray((body as { events?: unknown[] })?.events) &&
	(body as { events: unknown[] }).events.length > 0;
T(
	"IDOR",
	"bind another user's session id to my chat, then read it",
	"no events of theirs returned",
	`PATCH ${bind}, GET ${read.status}, events: ${leaked ? "LEAKED" : "none"}`,
	!leaked,
);
await s`delete from chat where id = ${mine.id}`;

// ---------- C. Input validation, injection, oversized and malformed bodies
const big = await st(
	req("/api/chats", {
		method: "POST",
		body: JSON.stringify({ title: "x", instructions: "a".repeat(70_000) }),
	}),
);
T("Input", "70 KB body", "413", String(big), big === 413);
const long = await st(
	req("/api/chats", {
		method: "POST",
		body: JSON.stringify({ title: "a".repeat(201) }),
	}),
);
T("Input", "title over 200 chars", "400", String(long), long === 400);
const nul = await req("/api/chats", {
	method: "POST",
	body: JSON.stringify({ title: "a\u0000b" }),
});
const nulBody =
	nul.status === 201 ? ((await nul.json()) as { id: string }) : null;
if (nulBody) await s`delete from chat where id = ${nulBody.id}`;
T(
	"Input",
	"NUL byte in a title (Postgres rejects \\0)",
	"400 or 201, never 500",
	String(nul.status),
	nul.status !== 500,
);
const sqli = await req("/api/chats", {
	method: "POST",
	body: JSON.stringify({ title: "x'); drop table chat; --" }),
});
const sqliId =
	sqli.status === 201 ? ((await sqli.json()) as { id: string }).id : null;
const stored = sqliId
	? (await s`select title from chat where id = ${sqliId}`)[0]?.title
	: null;
if (sqliId) await s`delete from chat where id = ${sqliId}`;
const chatTable = (await s`select to_regclass('chat') t`)[0]?.t;
T(
	"Input",
	"SQL injection in a title",
	"stored literally, table intact",
	`${sqli.status}, ${stored === "x'); drop table chat; --" ? "literal" : stored}, table ${chatTable ? "intact" : "GONE"}`,
	!!chatTable && (sqli.status === 400 || stored === "x'); drop table chat; --"),
);
const q = await st(
	req(`/api/me/apps/all?q=${encodeURIComponent("' OR 1=1 --")}`),
);
T("Input", "SQL injection in a search query", "not 500", String(q), q !== 500);
const deep = await st(
	req("/api/chats", {
		method: "POST",
		body: `${"[".repeat(5000)}${"]".repeat(5000)}`,
	}),
);
T(
	"Input",
	"5,000-level nested JSON",
	"400, not 500",
	String(deep),
	deep === 400,
);
const notJson = await st(
	req("/api/chats", { method: "POST", body: "{title:" }),
);
T("Input", "malformed JSON", "400", String(notJson), notJson === 400);
const proto = await req("/api/chats", {
	method: "POST",
	body: '{"title":"p","__proto__":{"admin":true},"constructor":{"prototype":{"x":1}}}',
});
const protoId =
	proto.status === 201 ? ((await proto.json()) as { id: string }).id : null;
const protoAdmin = protoId
	? (await s`select admin from chat where id = ${protoId}`)[0]?.admin
	: null;
if (protoId) await s`delete from chat where id = ${protoId}`;
T(
	"Input",
	"prototype pollution / mass assignment (admin: true)",
	"chat is not admin",
	`${proto.status}, admin=${protoAdmin}`,
	protoAdmin !== true,
);
const mass = await req("/api/chats", {
	method: "POST",
	body: JSON.stringify({ title: "m", admin: true, userId: otherUser, id: X }),
});
const massId =
	mass.status === 201 ? ((await mass.json()) as { id: string }).id : null;
const massRow = massId
	? (await s`select admin, user_id from chat where id = ${massId}`)[0]
	: null;
if (massId) await s`delete from chat where id = ${massId}`;
T(
	"Input",
	"mass assignment: admin, userId, id in body",
	"ignored (own user, not admin, new id)",
	`${mass.status}, ${JSON.stringify(massRow)}`,
	!massRow ||
		(massRow.admin !== true && massRow.user_id === ME && massId !== X),
);
const badType = await st(
	req("/api/files/upload", {
		method: "POST",
		body: JSON.stringify({
			chatId: RAND,
			name: "x.exe",
			type: "application/x-msdownload",
			size: 10,
		}),
	}),
);
T("Input", "upload an .exe type", "400", String(badType), badType === 400);
const huge = await st(
	req("/api/files/upload", {
		method: "POST",
		body: JSON.stringify({
			chatId: RAND,
			name: "x.txt",
			type: "text/plain",
			size: 101 * 1024 * 1024,
		}),
	}),
);
T("Input", "upload over 100 MB", "400", String(huge), huge === 400);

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
// ---------- F. Fix checks (added 2026-12-21 after the first run; expectations written before running)
const filler = Array.from({ length: 500 }, () => crypto.randomUUID());
await s`insert into chat (id, user_id, title) select unnest(${filler}::text[]), ${ME}, ${"zz-fill"}`;
const over = await req("/api/chats", {
	method: "POST",
	body: JSON.stringify({ title: "zz-over" }),
});
await s`delete from chat where user_id = ${ME} and title in (${"zz-fill"}, ${"zz-over"})`;
T(
	"Fix",
	"a user with 500 chats can't create another",
	"409",
	String(over.status),
	over.status === 409,
);
const [mineUp] =
	await s`insert into chat (id, user_id, title) values (${crypto.randomUUID()}, ${ME}, ${"zz-up"}) returning id`;
await s`delete from rate_limit where key = ${`upload-mb:${ME}`}`;
const ups: number[] = [];
for (let i = 0; i < 21; i++)
	ups.push(
		await st(
			req("/api/files/upload", {
				method: "POST",
				body: JSON.stringify({
					chatId: mineUp.id,
					name: `f${i}.txt`,
					type: "text/plain",
					size: 100 * 1024 * 1024,
				}),
			}),
		),
	);
await s`delete from rate_limit where key = ${`upload-mb:${ME}`}`;
await s`delete from chat where id = ${mineUp.id}`;
T(
	"Fix",
	"21 × 100 MB uploads in a day (2,100 MB > 2 GB)",
	"at least one 429",
	ups.join(","),
	ups.includes(429),
);
const [mineS] =
	await s`insert into chat (id, user_id, title) values (${crypto.randomUUID()}, ${ME}, ${"zz-s"}) returning id`;
const bind2 = await st(
	req(`/api/chats/${mineS.id}`, {
		method: "PATCH",
		body: JSON.stringify({ eveSessionId: other.chat.eve_session_id }),
	}),
);
await s`delete from chat where id = ${mineS.id}`;
T(
	"Fix",
	"attach another user's session id",
	"404 (not 500)",
	String(bind2),
	bind2 === 404,
);

await s`delete from chat where user_id = ${FAKE}`;
for (const r of rows)
	console.log(
		`${r.ok ? "PASS" : "FAIL"} | ${r.area} | ${r.name} | expected: ${r.expect} | got: ${r.got}`,
	);
console.log(`\n${rows.filter((r) => r.ok).length}/${rows.length} passed`);

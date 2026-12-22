import { ME, otherUser, RAND, req, s, st, T, X } from "./platform-kit";

export async function inputChecks() {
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
		!!chatTable &&
			(sqli.status === 400 || stored === "x'); drop table chat; --"),
	);
	const q = await st(
		req(`/api/me/apps/all?q=${encodeURIComponent("' OR 1=1 --")}`),
	);
	T(
		"Input",
		"SQL injection in a search query",
		"not 500",
		String(q),
		q !== 500,
	);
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
}

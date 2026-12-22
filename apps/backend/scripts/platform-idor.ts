import { ME, other, otherUser, req, s, st, T, X } from "./platform-kit";

export async function idorChecks() {
	// ---------- B. IDOR: another user's chat, session and files
	const titleBefore = (await s`select title from chat where id = ${X}`)[0]
		?.title;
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
	const titleAfter = (await s`select title from chat where id = ${X}`)[0]
		?.title;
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
}

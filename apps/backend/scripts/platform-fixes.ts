import { ME, other, req, s, st, T } from "./platform-kit";

export async function fixChecks() {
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
}

import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { neon } from "@neondatabase/serverless";

export const API = "http://localhost:8787";
export const tok = readFileSync(`${homedir()}/.hx_tok`, "utf8").trim();
export const other = JSON.parse(
	readFileSync(`${homedir()}/.hx_other.json`, "utf8"),
) as {
	chat: { id: string; eve_session_id: string };
};
export const s = neon(process.env.DATABASE_URL!);
export const ME = "ab78c021-569f-4325-a2ff-bf622c631295";
// Target: a throwaway chat owned by a fake second user (never a real user's data).
export const FAKE = `zz-victim-${crypto.randomUUID()}`;
export const X = crypto.randomUUID();
await s`insert into chat (id, user_id, title) values (${X}, ${FAKE}, ${"victim chat"})`;
export const RAND = crypto.randomUUID();
export const rows: {
	area: string;
	name: string;
	expect: string;
	got: string;
	ok: boolean;
}[] = [];
export const T = (
	area: string,
	name: string,
	expect: string,
	got: string,
	ok: boolean,
) => rows.push({ area, name, expect, got, ok });
export const req = (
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
export const st = async (p: Promise<Response>) => (await p).status;
// The fake second user whose chat the IDOR checks target.
export const otherUser = FAKE;

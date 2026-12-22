// Skipped unless TEST_DATABASE_URL; use a throwaway Neon branch, never production.
import { afterAll, describe, expect, test } from "bun:test";
import { routesSetup } from "./routes-setup";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"routes (TEST_DATABASE_URL)",
	async () => {
		const { cleanup, db, chat, userProviderKey, inArray, users, as } =
			await routesSetup();
		afterAll(cleanup);

		test("a chat can be created, listed, saved, read and deleted", async () => {
			const [me] = users;
			const created = await as(me, "/api/chats", {
				method: "POST",
				body: JSON.stringify({ title: "  Hello  " }),
			});
			expect(created.status).toBe(201);
			const { id } = await created.json();

			const list = await (await as(me, "/api/chats")).json();
			expect(list.chats.map((c: { id: string }) => c.id)).toContain(id);

			const saved = await as(me, `/api/chats/${id}`, {
				method: "PATCH",
				body: JSON.stringify({ eveSessionId: `sess-${id}` }),
			});
			expect(saved.status).toBe(200);
			const got = await (await as(me, `/api/chats/${id}`)).json();
			expect(got.chat).toMatchObject({
				title: "Hello",
				eveSessionId: `sess-${id}`,
			});

			const { agentEvent } = await import("@repo/shared/schema");
			const ev = (line: number) => ({
				sessionId: `sess-${id}`,
				line,
				index: 0,
				userId: me,
				type: "content.completed",
				scope: {},
				data: { line },
			});
			await db.insert(agentEvent).values([ev(0), ev(1), ev(2)]);
			const lines = async (q: string) =>
				(await (await as(me, `/api/chats/${id}${q}`)).json()).events.map(
					(e: { meta: { position: { line: number } } }) => e.meta.position.line,
				);
			expect(await lines("")).toEqual([0, 1, 2]);
			expect(await lines("?after=1")).toEqual([2]);
			expect(await lines("?after=2")).toEqual([]);
			expect((await as(me, `/api/chats/${id}?after=x`)).status).toBe(400);

			expect(
				(await as(me, `/api/chats/${id}`, { method: "DELETE" })).status,
			).toBe(200);
			expect((await as(me, `/api/chats/${id}`)).status).toBe(404);
		});

		test("another user's chat is not found, and bad input is refused", async () => {
			const [me, other] = users;
			const { id } = await (
				await as(me, "/api/chats", {
					method: "POST",
					body: JSON.stringify({ title: "mine" }),
				})
			).json();
			expect((await as(other, `/api/chats/${id}`)).status).toBe(404);
			expect(
				(await as(other, `/api/chats/${id}`, { method: "DELETE" })).status,
			).toBe(404);
			expect((await as(me, "/api/chats/not-a-uuid")).status).toBe(404);
			const empty = await as(me, "/api/chats", {
				method: "POST",
				body: JSON.stringify({ title: "   " }),
			});
			expect(empty.status).toBe(400);
		});

		test("a provider key is stored sealed, per user, and never returned", async () => {
			const [me, other] = users;
			const put = (id: string, apiKey: string) =>
				as(me, `/api/me/providers/${id}`, {
					method: "PUT",
					body: JSON.stringify({ values: { apiKey } }),
				});
			expect((await put("openai", "sk-test-abcd1234")).status).toBe(200);
			expect((await put("not-a-provider", "sk-test-abcd1234")).status).toBe(
				404,
			);
			expect((await put("openai", "has space")).status).toBe(400);
			const [row] = await db
				.select()
				.from(userProviderKey)
				.where(inArray(userProviderKey.userId, [me]));
			expect(row.sealed).not.toContain("sk-test");
			const body = await (await as(me, "/api/me/providers")).text();
			expect(body).not.toContain("sk-test");
			const list = JSON.parse(body);
			expect(
				list.providers.find((p: { id: string }) => p.id === "openai").saved,
			).toEqual({ hint: "…1234", config: {} });
			expect(list.models.length).toBeGreaterThan(0);
			const theirs = await (await as(other, "/api/me/providers")).json();
			expect(theirs.models).toEqual([]);
			expect(
				(await as(other, "/api/me/providers/openai", { method: "DELETE" }))
					.status,
			).toBe(404);
			expect(
				(await as(me, "/api/me/providers/openai", { method: "DELETE" })).status,
			).toBe(200);
		});
	},
);

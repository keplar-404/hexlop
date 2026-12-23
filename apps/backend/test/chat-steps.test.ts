// Skipped unless TEST_DATABASE_URL; use a throwaway Neon branch, never production.
import { afterAll, describe, expect, test } from "bun:test";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"old steps (TEST_DATABASE_URL)",
	async () => {
		process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
		const { db, pool } = await import("../src/db");
		const { agentEvent } = await import("@repo/shared/schema");
		const { deleteOldSteps } = await import("@repo/shared/chat-steps");
		const { eq } = await import("drizzle-orm");
		const sessionId = `test-${crypto.randomUUID()}`;
		const mine = eq(agentEvent.sessionId, sessionId);
		afterAll(async () => {
			await db.delete(agentEvent).where(mine);
			await pool.end();
		});

		test("old steps go; words, files and new steps stay", async () => {
			// Both dates are far in the past, so no real chat in this database is touched.
			const old = new Date("1999-01-01");
			const fresh = new Date("1999-02-01");
			const call = (callId: string, name: string, input = {}) => ({
				callId,
				capability: { kind: "tool", name },
				input,
			});
			const turn = (at: Date, n: string): [string, object, Date][] => [
				["delivery.consumed", { parts: [{ kind: "text", text: "hi" }] }, at],
				["model.requested", {}, at],
				["model.started", {}, at],
				["content.completed", { kind: "reasoning", phase: "narration" }, at],
				["call.requested", call(`a${n}`, "web_search"), at],
				["call.settled", { callId: `a${n}` }, at],
				["call.requested", call(`b${n}`, "share_file"), at],
				["call.settled", { callId: `b${n}` }, at],
				[
					"call.requested",
					call(`c${n}`, "agent", { message: 'You are the chat agent "Ana"' }),
					at,
				],
				["interaction.opened", { interactionId: `i${n}` }, at],
				["interaction.settled", { interactionId: `i${n}` }, at],
				["interaction.opened", { interactionId: `open${n}` }, at],
				["content.completed", { kind: "text", phase: "reply" }, at],
				["usage.recorded", {}, at],
			];
			const rows = [...turn(old, "1"), ...turn(fresh, "2")];
			await db.insert(agentEvent).values(
				rows.map(([type, data, createdAt], line) => ({
					sessionId,
					line,
					index: 0,
					type,
					data,
					createdAt,
				})),
			);
			const cut = new Date("1999-01-15");
			expect(await deleteOldSteps(db, cut)).toBe(1);
			expect(await deleteOldSteps(db, cut)).toBe(0);
			const left = await db
				.select({ type: agentEvent.type, data: agentEvent.data })
				.from(agentEvent)
				.where(mine)
				.orderBy(agentEvent.line);
			const name = (r: (typeof left)[number]) => {
				const d = r.data as { callId?: string; interactionId?: string };
				return [r.type, d.callId ?? d.interactionId].filter(Boolean).join(" ");
			};
			expect(left.slice(0, -14).map(name)).toEqual([
				"delivery.consumed",
				"model.requested",
				"call.requested b1",
				"call.settled b1",
				"call.requested c1",
				"interaction.opened open1",
				"content.completed",
			]);
			expect(left).toHaveLength(7 + 14);
		});
	},
);

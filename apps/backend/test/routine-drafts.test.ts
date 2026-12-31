// Skipped unless TEST_DATABASE_URL; use a throwaway Neon branch, never production.
import { afterAll, describe, expect, test } from "bun:test";
import type { ApprovalAction } from "@repo/shared/routines";
import { routesSetup } from "./routes-setup";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
	"routine drafts (TEST_DATABASE_URL)",
	async () => {
		const { cleanup, db, inArray, users, as } = await routesSetup();
		const { decideDraft } = await import("@repo/shared/routine-decide");
		const { creditLedger, userCredit } = await import("@repo/shared/credits");
		const { routine, routineApproval, routineRun } = await import(
			"@repo/shared/routines"
		);
		const [me, other] = users;
		const routineId = crypto.randomUUID();
		const runId = crypto.randomUUID();
		afterAll(async () => {
			for (const t of [routineApproval, routineRun, routine])
				await db.delete(t).where(inArray(t.userId, users));
			for (const t of [creditLedger, userCredit])
				await db.delete(t).where(inArray(t.userId, users));
			await cleanup();
		});
		const file = `u/${me}/c/1/x/invoice%201.pdf`;
		const action: ApprovalAction = {
			tool: "GMAIL_SEND_EMAIL",
			arguments: {
				body: "Hello",
				user_id: "me",
				attachment: { hexlop_file: file },
			},
		};
		const draft = async () => {
			const id = crypto.randomUUID();
			const about = { title: "Email", summary: "Gmail", preview: "Hello" };
			await db.insert(routineApproval).values({
				...{ id, userId: me, routineId, runId, chatId: "c", action },
				...about,
			});
			return id;
		};
		await db.insert(routine).values({
			...{ id: routineId, userId: me, name: "Bills", instructions: "x" },
			...{ startAt: "", repeat: "once", timezone: "UTC", enabled: false },
		});

		test("shows its texts and file to its owner only, never the raw action", async () => {
			await draft();
			for (const path of ["approvals", routineId]) {
				const res = await as(me, `/api/routines/${path}`);
				const [d] = (await res.json()).approvals;
				expect(d).toMatchObject({
					kind: "app",
					texts: [{ name: "body", value: "Hello" }],
					files: [
						{ key: file, name: "invoice 1.pdf", type: "application/pdf" },
					],
				});
				expect(d.action).toBeUndefined();
			}
			const theirs = await as(other, "/api/routines/approvals");
			expect((await theirs.json()).approvals).toEqual([]);
		});

		test("runs once, with the owner's own words", async () => {
			const id = await draft();
			const ran: ApprovalAction[] = [];
			const approve = (user: string) =>
				decideDraft(
					db,
					user,
					id,
					"approve",
					async (_, a) => {
						ran.push(a);
						return { successful: true };
					},
					{ body: "Hello Ana", user_id: "you" },
				);
			expect(await approve(other)).toBeNull();
			expect(await approve(me)).toMatchObject({ status: "done" });
			expect(await approve(me)).toBeNull();
			expect(ran).toEqual([
				{ ...action, arguments: { ...action.arguments, body: "Hello Ana" } },
			]);
		});
	},
);

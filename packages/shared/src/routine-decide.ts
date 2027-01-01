import { and, eq, gt, sql } from "drizzle-orm";
import { charge } from "./credits";
import type { Db } from "./db";
import { editDraft } from "./draft-text";
import {
	APPROVAL_TTL_MS,
	type ApprovalAction,
	routineApproval,
	routineRun,
} from "./routines";

type Execute = (
	userId: string,
	action: ApprovalAction,
) => Promise<{ successful?: boolean; data?: unknown; error?: unknown }>;

// The user's answer to a routine's draft, from the website or a messenger. Null: already handled or
// expired. Claimed in one update, so a double click acts once.
export async function decideDraft(
	db: Db,
	userId: string,
	id: string,
	decision: "approve" | "cancel",
	execute: Execute,
	edits: Record<string, string> = {},
) {
	const [a] = await db
		.update(routineApproval)
		.set({
			status: decision === "approve" ? "approved" : "cancelled",
			decidedAt: new Date(),
		})
		.where(
			and(
				eq(routineApproval.id, id),
				eq(routineApproval.userId, userId),
				eq(routineApproval.status, "pending"),
				gt(routineApproval.createdAt, new Date(Date.now() - APPROVAL_TTL_MS)),
			),
		)
		.returning();
	if (!a) return null;
	// The run waited only on drafts: with none left, it counts as done.
	const settle = () =>
		db.execute(sql`
			update user_routine_run set status = 'ok'
			where id = ${a.runId} and user_id = ${userId} and status = 'needs_you'
			and not exists (select 1 from user_routine_approval where run_id = ${a.runId} and status = 'pending')`);
	if (decision === "cancel" || !a.action) {
		await settle();
		return { status: a.status, chatId: a.chatId };
	}
	const action = editDraft(a.action, edits);
	const r = await execute(userId, action).catch((e: Error) => ({
		successful: false,
		error: e.message,
		data: null,
	}));
	const ok = r.successful === true;
	// The app action costs like one in a chat (toolCredits in the agent); once per draft.
	await charge(db, userId, `app-action:${a.id}`, 1, "chat", "App action");
	const result = ok
		? JSON.stringify(r.data ?? {}).slice(0, 2000)
		: String(r.error ?? "The action failed.").slice(0, 2000);
	await db
		.update(routineApproval)
		.set({ status: ok ? "done" : "failed", result, action })
		.where(eq(routineApproval.id, a.id));
	// Done only after the action worked; a failed action fails the run, so it shows.
	if (ok) await settle();
	else
		await db
			.update(routineRun)
			.set({
				status: "failed",
				error: `Approved action failed: ${result}`.slice(0, 500),
			})
			.where(and(eq(routineRun.id, a.runId), eq(routineRun.userId, userId)));
	return {
		status: ok ? ("done" as const) : ("failed" as const),
		result,
		chatId: a.chatId,
	};
}

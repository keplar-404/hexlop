import { filesIn } from "@repo/shared/app-files";
import { draftTexts } from "@repo/shared/draft-text";
import { nameOfKey, ownsKey, typeOf } from "@repo/shared/files";
import {
	APPROVAL_TTL_MS,
	type ApprovalAction,
	routineApproval,
} from "@repo/shared/routines";
import { and, eq, gt } from "drizzle-orm";

// A waiting draft as the website shows it, read the same way by the inbox and the routine's page.
export const draftColumns = {
	id: routineApproval.id,
	runId: routineApproval.runId,
	chatId: routineApproval.chatId,
	title: routineApproval.title,
	summary: routineApproval.summary,
	preview: routineApproval.preview,
	action: routineApproval.action,
	createdAt: routineApproval.createdAt,
};

export const waiting = (userId: string) =>
	and(
		eq(routineApproval.userId, userId),
		eq(routineApproval.status, "pending"),
		gt(routineApproval.createdAt, new Date(Date.now() - APPROVAL_TTL_MS)),
	);

export const asDraft =
	(userId: string) =>
	<T extends { action: ApprovalAction | null }>({ action, ...draft }: T) => ({
		...draft,
		kind: action ? ("app" as const) : ("chat" as const),
		texts: draftTexts(action),
		files: filesIn(action?.arguments)
			.filter((key) => ownsKey(userId, key))
			.map((key) => {
				const name = nameOfKey(key);
				return { key, name, type: typeOf(name) };
			}),
	});

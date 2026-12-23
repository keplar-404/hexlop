"use client";

import { runPath } from "@repo/shared/paths";
import { useRouter } from "next/navigation";
import type { StackItem } from "@/components/chat/approval-stack";
import { refreshRoutines } from "./data";
import { DraftCard, useDraftActions } from "./draft-actions";
import { useDrafts } from "./inbox";

// This agent's routine drafts as cards for the chat's approval stack, plus their Review dialog.
export function useAgentDrafts(agentId?: string) {
	const router = useRouter();
	const all = useDrafts().data?.approvals ?? [];
	const drafts = agentId ? all.filter((d) => d.agentId === agentId) : [];
	const openRun = (a: (typeof all)[number]) =>
		router.push(runPath(a.routineId, a.chatId));
	const { busy, decide, setReview, dialog } = useDraftActions(
		() => refreshRoutines(),
		openRun,
	);
	const items: StackItem[] = drafts.map((a) => ({
		key: `draft:${a.id}`,
		label: `${a.routineName}: ${a.title}`,
		node: (
			<DraftCard
				a={a}
				busy={busy === a.id}
				onReview={() => setReview(a)}
				onDecide={(d) => decide(a, d)}
				onOpenRun={() => openRun(a)}
			/>
		),
	}));
	return { items, dialog };
}

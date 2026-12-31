"use client";

import { ClipboardCheckIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AskCard } from "@/components/chat/ask-card";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import type { RoutinePage as Page } from "./data";
import { when } from "./routine-format";
import { ReviewDraft } from "./routine-review";

export type Approval = Page["approvals"][number] & { routineName?: string };
export type Decide<A> = (
	a: A,
	decision: "approve" | "cancel",
	edits?: Record<string, string>,
) => void;

// Approve or cancel a routine draft (one claimed update server-side, so a double click acts
// once), with the Review dialog. Shared by the routine page, the inbox and the chat.
export function useDraftActions<A extends Approval>(
	onDecided: () => void,
	showRun: (a: A) => void,
) {
	const [review, setReview] = useState<A>();
	const [busy, setBusy] = useState<string>();
	async function decide(
		a: A,
		decision: "approve" | "cancel",
		edits?: Record<string, string>,
	) {
		setBusy(a.id);
		const res = await api.api.routines.approvals[":id"]
			.$post({ param: { id: a.id }, json: { decision, edits } })
			.catch(() => undefined);
		setBusy(undefined);
		setReview(undefined);
		const body = (await res?.json().catch(() => ({}))) as
			| { error?: string; result?: string }
			| undefined;
		onDecided();
		if (!res?.ok)
			return toast.error(body?.error ?? body?.result ?? "That didn't work.");
		if (decision === "cancel") return toast("Draft cancelled");
		if (a.kind === "chat") return showRun(a);
		toast.success("Approved and done");
	}
	const dialog = (
		<ReviewDraft
			review={review}
			busy={!!busy}
			onClose={() => setReview(undefined)}
			decide={(a, d, edits) => decide(a as A, d, edits)}
		/>
	);
	return { busy, decide, setReview, dialog };
}

// One routine draft as a card, the same shape as the chat's approval card.
export function DraftCard({
	a,
	busy,
	onReview,
	onDecide,
	onOpenRun,
}: {
	a: Approval;
	busy: boolean;
	onReview: () => void;
	onDecide: (d: "approve" | "cancel") => void;
	onOpenRun: () => void;
}) {
	return (
		<AskCard
			title={a.routineName ? `${a.routineName}: ${a.title}` : a.title}
			reason={
				<>
					{a.summary} · from{" "}
					<button
						type="button"
						className="underline-offset-2 hover:underline"
						onClick={onOpenRun}
					>
						run of {when(a.createdAt)}
					</button>
				</>
			}
			busy={busy ? "One moment…" : undefined}
			evidence={{
				head: "Draft",
				rows: [
					...a.files.map((f) => `📎 ${f.name}`),
					...a.preview.split("\n").filter(Boolean),
				].slice(0, 3),
				chip: (
					<>
						<ClipboardCheckIcon className="size-3.5 text-primary" />
						Nothing sent yet
					</>
				),
			}}
		>
			<Button size="sm" onClick={() => onDecide("approve")}>
				Approve
			</Button>
			<Button size="sm" variant="outline" onClick={onReview}>
				Review
			</Button>
			<Button size="sm" variant="ghost" onClick={() => onDecide("cancel")}>
				Cancel
			</Button>
		</AskCard>
	);
}

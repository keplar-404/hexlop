"use client";

import { ClipboardCheckIcon, LoaderCircleIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import type { RoutinePage as Page } from "./data";
import { when } from "./routine-format";
import { ReviewDraft } from "./routine-review";

export type Approval = Page["approvals"][number] & { routineName?: string };

// Approve or cancel a routine draft (one claimed update server-side, so a double click acts
// once), with the Review dialog. Shared by the routine page, the inbox and the chat.
export function useDraftActions<A extends Approval>(
	onDecided: () => void,
	showRun: (a: A) => void,
) {
	const [review, setReview] = useState<A>();
	const [busy, setBusy] = useState<string>();
	async function decide(a: A, decision: "approve" | "cancel") {
		setBusy(a.id);
		const res = await api.api.routines.approvals[":id"]
			.$post({ param: { id: a.id }, json: { decision } })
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
			decide={(a, d) => decide(a as A, d)}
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
		<div className="flex flex-wrap items-start gap-3 rounded-xl border bg-card p-3.5 shadow-xs">
			<span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
				<ClipboardCheckIcon className="size-4" />
			</span>
			<div className="flex min-w-48 flex-1 flex-col gap-0.5">
				<p className="text-sm font-medium">
					{a.routineName ? `${a.routineName}: ` : ""}
					{a.title}
				</p>
				<p className="truncate text-sm text-muted-foreground">
					{a.summary} · from{" "}
					<button
						type="button"
						className="underline-offset-2 hover:underline"
						onClick={onOpenRun}
					>
						run of {when(a.createdAt)}
					</button>
				</p>
			</div>
			<div className="flex shrink-0 gap-2">
				<Button size="sm" variant="outline" onClick={onReview}>
					Review
				</Button>
				<Button
					size="sm"
					variant="ghost"
					disabled={busy}
					onClick={() => onDecide("cancel")}
				>
					Cancel
				</Button>
				<Button size="sm" disabled={busy} onClick={() => onDecide("approve")}>
					{busy && <LoaderCircleIcon className="animate-spin" />}
					Approve
				</Button>
			</div>
		</div>
	);
}

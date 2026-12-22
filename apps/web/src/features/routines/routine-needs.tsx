"use client";

import { CheckIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Glide } from "@/components/ui/glide";
import {
	Item,
	ItemActions,
	ItemContent,
	ItemDescription,
	ItemGroup,
	ItemMedia,
	ItemTitle,
} from "@/components/ui/item";
import { api } from "@/lib/api";
import { type RoutinePage as Page, refreshRoutines } from "./data";
import { when } from "./routine-format";
import { ReviewDraft } from "./routine-review";

type Approval = Page["approvals"][number];

// "Needs you": drafts waiting for approval; Review shows the draft, then approve or cancel.
export function RoutineNeeds({
	id,
	approvals,
	showRun,
}: {
	id: string;
	approvals: Approval[];
	showRun: (chatId: string) => void;
}) {
	const [review, setReview] = useState<Approval>();
	const [busy, setBusy] = useState<string>();
	async function decide(a: Approval, decision: "approve" | "cancel") {
		setBusy(a.id);
		const res = await api.api.routines.approvals[":id"]
			.$post({ param: { id: a.id }, json: { decision } })
			.catch(() => undefined);
		setBusy(undefined);
		setReview(undefined);
		const body = (await res?.json().catch(() => ({}))) as
			| { error?: string; result?: string }
			| undefined;
		refreshRoutines(id);
		if (!res?.ok)
			return toast.error(body?.error ?? body?.result ?? "That didn't work.");
		if (decision === "cancel") return toast("Draft cancelled");
		if (a.kind === "chat") return showRun(a.chatId);
		toast.success("Approved and done");
	}
	return (
		<>
			<section className="flex flex-col gap-2">
				{approvals.length === 0 ? (
					<Item variant="outline" size="sm">
						<ItemMedia>
							<CheckIcon />
						</ItemMedia>
						<ItemContent>
							<ItemTitle className="font-normal text-muted-foreground">
								<span className="font-medium text-foreground">Needs you:</span>
								Nothing waiting on you
							</ItemTitle>
						</ItemContent>
					</Item>
				) : (
					<h2 className="flex items-center gap-2 text-sm font-medium">
						Needs you <Badge>{approvals.length}</Badge>
					</h2>
				)}
				<ItemGroup className="gap-2">
					<Glide items="[data-glide-item]" />
					{approvals.map((a) => (
						<Item
							key={a.id}
							variant="outline"
							size="sm"
							data-glide-item
							className="flex-wrap"
						>
							<ItemContent className="min-w-48">
								<ItemTitle className="w-full">
									<span className="truncate">{a.title}</span>
								</ItemTitle>
								<ItemDescription className="truncate">
									{a.summary} · from{" "}
									<button
										type="button"
										className="underline-offset-2 hover:underline"
										onClick={() => showRun(a.chatId)}
									>
										run of {when(a.createdAt)}
									</button>
								</ItemDescription>
							</ItemContent>
							<ItemActions>
								<Button
									size="sm"
									variant="outline"
									onClick={() => setReview(a)}
								>
									Review
								</Button>
								<Button
									size="sm"
									variant="ghost"
									disabled={busy === a.id}
									onClick={() => decide(a, "cancel")}
								>
									Cancel
								</Button>
								<Button
									size="sm"
									disabled={busy === a.id}
									onClick={() => decide(a, "approve")}
								>
									Approve
								</Button>
							</ItemActions>
						</Item>
					))}
				</ItemGroup>
			</section>
			<ReviewDraft
				review={review}
				busy={!!busy}
				onClose={() => setReview(undefined)}
				decide={decide}
			/>
		</>
	);
}

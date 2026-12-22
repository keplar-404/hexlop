"use client";

import { CheckIcon } from "lucide-react";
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
import { type Approval, useDraftActions } from "./draft-actions";
import { when } from "./routine-format";

// "Needs you": drafts waiting for approval; Review shows the draft, then approve or cancel.
// A list for the routine page and the inbox; the chat shows them as cards (draft-actions.tsx).
export function RoutineNeeds<A extends Approval>({
	approvals,
	showRun,
	onDecided,
	hideEmpty,
	title = "Needs you",
}: {
	approvals: A[];
	showRun: (a: A) => void;
	onDecided: () => void;
	hideEmpty?: boolean;
	title?: string;
}) {
	const { busy, decide, setReview, dialog } = useDraftActions(
		onDecided,
		showRun,
	);
	if (hideEmpty && approvals.length === 0) return null;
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
						{title} <Badge>{approvals.length}</Badge>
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
									<span className="truncate">
										{a.routineName ? `${a.routineName}: ` : ""}
										{a.title}
									</span>
								</ItemTitle>
								<ItemDescription className="truncate">
									{a.summary} · from{" "}
									<button
										type="button"
										className="underline-offset-2 hover:underline"
										onClick={() => showRun(a)}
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
			{dialog}
		</>
	);
}

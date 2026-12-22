"use client";

import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import type { RoutinePage as Page } from "./data";

type Approval = Page["approvals"][number];

// A waiting draft in full, to approve or cancel.
export function ReviewDraft({
	review,
	busy,
	onClose,
	decide,
}: {
	review?: Approval;
	busy: boolean;
	onClose: () => void;
	decide: (a: Approval, decision: "approve" | "cancel") => void;
}) {
	return (
		<Dialog open={!!review} onOpenChange={(o) => !o && onClose()}>
			<DialogContent className="sm:max-w-xl">
				<DialogHeader>
					<DialogTitle>{review?.title}</DialogTitle>
					<DialogDescription>{review?.summary}</DialogDescription>
				</DialogHeader>
				<pre className="max-h-[50vh] overflow-auto rounded-md bg-muted p-3 text-sm whitespace-pre-wrap">
					{review?.preview}
				</pre>
				<DialogFooter>
					<Button
						variant="outline"
						disabled={busy}
						onClick={() => review && decide(review, "cancel")}
					>
						Cancel draft
					</Button>
					<Button
						disabled={busy}
						onClick={() => review && decide(review, "approve")}
					>
						Approve
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

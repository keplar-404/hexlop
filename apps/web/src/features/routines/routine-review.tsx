"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import type { Approval, Decide } from "./draft-actions";
import { DraftEdit } from "./draft-edit";
import { DraftFiles } from "./draft-files";

// A waiting draft in full, to change, approve or cancel.
export function ReviewDraft({
	review,
	busy,
	onClose,
	decide,
}: {
	review?: Approval;
	busy: boolean;
	onClose: () => void;
	decide: Decide<Approval>;
}) {
	return (
		<Dialog open={!!review} onOpenChange={(o) => !o && onClose()}>
			<DialogContent className="sm:max-w-xl">
				{review && (
					<Draft key={review.id} review={review} busy={busy} decide={decide} />
				)}
			</DialogContent>
		</Dialog>
	);
}

function Draft({
	review,
	busy,
	decide,
}: {
	review: Approval;
	busy: boolean;
	decide: Decide<Approval>;
}) {
	const [edits, setEdits] = useState<Record<string, string>>();
	return (
		<>
			<DialogHeader>
				<DialogTitle>{review.title}</DialogTitle>
				<DialogDescription>{review.summary}</DialogDescription>
			</DialogHeader>
			<DraftFiles files={review.files} />
			{edits ? (
				<DraftEdit texts={review.texts} edits={edits} onEdit={setEdits} />
			) : (
				<pre className="max-h-[50vh] overflow-auto rounded-md bg-muted p-3 text-sm whitespace-pre-wrap">
					{review.preview}
				</pre>
			)}
			<DialogFooter>
				<Button
					variant="outline"
					disabled={busy}
					onClick={() => decide(review, "cancel")}
				>
					Cancel draft
				</Button>
				{!edits && review.texts.length > 0 && (
					<Button
						variant="outline"
						disabled={busy}
						onClick={() => setEdits({})}
					>
						Edit
					</Button>
				)}
				<Button
					disabled={busy}
					onClick={() => decide(review, "approve", edits)}
				>
					Approve
				</Button>
			</DialogFooter>
		</>
	);
}

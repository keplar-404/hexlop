"use client";

import { HOME } from "@repo/shared/paths";
import { Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { dropCachedChat, forgetChatCheck } from "@/lib/chat-cache";
import { forgetRoutine } from "./data";

// The trash button and its confirm: deletes the routine and its run chats.
export function DeleteRoutine({
	id,
	name,
	runs,
	onBack,
}: {
	id: string;
	name: string;
	runs: number;
	onBack?: () => void;
}) {
	const router = useRouter();
	const [open, setOpen] = useState(false);
	const [busy, setBusy] = useState(false);
	async function remove() {
		setBusy(true);
		const res = await api.api.routines[":id"]
			.$delete({ param: { id } })
			.catch(() => undefined);
		setBusy(false);
		if (!res?.ok) return toast.error("Could not delete the routine.");
		const { chatIds } = (await res.json()) as { chatIds: string[] };
		for (const c of chatIds) {
			void dropCachedChat(c);
			forgetChatCheck(c);
		}
		setOpen(false);
		if (onBack) onBack();
		else router.push(HOME);
		forgetRoutine(id);
		toast("Routine deleted");
	}
	return (
		<>
			<Button
				variant="outline"
				size="icon-sm"
				aria-label="Delete routine"
				title="Delete routine"
				className="hover:text-destructive"
				onClick={() => setOpen(true)}
			>
				<Trash2Icon />
			</Button>
			<Dialog open={open} onOpenChange={setOpen}>
				<DialogContent className="sm:max-w-md">
					<DialogHeader>
						<DialogTitle>Delete “{name}”?</DialogTitle>
						<DialogDescription>
							This deletes the routine, all {runs} of its run chats and their
							files, and any drafts waiting on you. It can't be undone.
						</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button variant="outline" onClick={() => setOpen(false)}>
							Cancel
						</Button>
						<Button variant="destructive" disabled={busy} onClick={remove}>
							{busy ? "Deleting…" : "Delete routine"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	);
}

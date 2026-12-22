"use client";

import { SquarePenIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { DialogFooter } from "@/components/ui/dialog";

// Right-click (or long-press) a row: Edit agent, and Delete… when it can be deleted.
export function AgentRowMenu({
	children,
	onOpen,
	onEdit,
	onDelete,
}: {
	children: React.ReactNode;
	onOpen: () => void;
	onEdit: () => void;
	onDelete?: () => void;
}) {
	return (
		<ContextMenu onOpenChange={(o) => o && onOpen()}>
			<ContextMenuTrigger className="contents">{children}</ContextMenuTrigger>
			<ContextMenuContent className="min-w-44">
				<ContextMenuItem onClick={onEdit}>
					<SquarePenIcon />
					Edit agent
				</ContextMenuItem>
				{onDelete && (
					<ContextMenuItem variant="destructive" onClick={onDelete}>
						<Trash2Icon />
						Delete…
					</ContextMenuItem>
				)}
			</ContextMenuContent>
		</ContextMenu>
	);
}

// The dialog's first step: Change (loads the form) or Delete.
export function AgentChoice({
	loading,
	onChange,
	onDelete,
}: {
	loading: boolean;
	onChange: () => void;
	onDelete?: () => void;
}) {
	return (
		<DialogFooter>
			<Button variant="outline" disabled={loading} onClick={onChange}>
				<SquarePenIcon data-icon="inline-start" />
				{loading ? "Loading…" : "Change"}
			</Button>
			{onDelete && (
				<Button variant="destructive" onClick={onDelete}>
					<Trash2Icon data-icon="inline-start" />
					Delete
				</Button>
			)}
		</DialogFooter>
	);
}

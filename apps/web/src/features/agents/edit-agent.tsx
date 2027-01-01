"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { fetchAgent, saveAgent } from "./agent-data";
import { type AgentFields, AgentForm } from "./agent-form";
import { AgentChoice, AgentRowMenu } from "./agent-menu";

// Right-click (or long-press) a row: edit or delete its agent.
export function AgentMenu({
	children,
	chat,
	onRenamed,
	onDelete,
}: {
	chat: { id: string; title: string; avatar?: string | null };
	onRenamed: (change: {
		title: string;
		avatar?: string | null;
		blurb?: string;
	}) => void;
	onDelete?: () => void;
	children: React.ReactNode;
}) {
	const [open, setOpen] = useState(false);
	const [editing, setEditing] = useState<AgentFields>();
	const [loading, setLoading] = useState(false);
	// Opened from "Edit agent": show the loading form, not the Change/Delete choice.
	const [wantEdit, setWantEdit] = useState(false);

	// Fetched when the menu opens, so the form is usually ready by the click.
	const pending = useRef<ReturnType<typeof fetchAgent>>(undefined);
	const load = () =>
		(pending.current ??= fetchAgent(chat.id).finally(() => {
			// Next open fetches fresh data.
			setTimeout(() => {
				pending.current = undefined;
			}, 30_000);
		}));

	const startEdit = () => {
		setEditing(undefined);
		setWantEdit(true);
		setOpen(true);
		void change();
	};

	async function change() {
		setLoading(true);
		const body = await load();
		setLoading(false);
		if (!body || !("chat" in body)) {
			setWantEdit(false);
			return void toast.error("Could not load this chat.");
		}
		setEditing({
			title: body.chat.title,
			instructions: body.chat.instructions ?? "",
			avatar: body.chat.avatar ?? undefined,
			memory: body.chat.memory ?? "",
		});
	}

	async function save({ memory, ...fields }: AgentFields) {
		if (!(await saveAgent(chat.id, { memory, ...fields }, editing?.memory)))
			return false;
		pending.current = undefined;
		onRenamed({
			title: fields.title,
			avatar: fields.avatar ?? chat.avatar,
			blurb: fields.instructions.slice(0, 80),
		});
		setOpen(false);
	}

	return (
		<>
			<AgentRowMenu
				onOpen={() => void load()}
				onEdit={startEdit}
				onDelete={
					onDelete &&
					(() => {
						setEditing(undefined);
						setWantEdit(false);
						setOpen(true);
					})
				}
			>
				{children}
			</AgentRowMenu>
			<Dialog open={open} onOpenChange={setOpen}>
				<DialogContent
					className={cn(
						"max-h-[calc(100dvh-2rem)] overflow-y-auto",
						editing || wantEdit ? "sm:max-w-2xl" : "sm:max-w-lg",
					)}
				>
					<DialogHeader className="min-w-0">
						<DialogTitle className="truncate pr-8 pb-1" title={chat.title}>
							{editing || wantEdit ? "Change agent" : chat.title}
						</DialogTitle>
						<DialogDescription>
							{editing || wantEdit
								? "Its new name and instructions apply from the next message."
								: onDelete
									? "Change this chat's agent, or delete the chat and its routines."
									: "Change this chat's agent. It can't be deleted."}
						</DialogDescription>
					</DialogHeader>
					{editing ? (
						<AgentForm
							initial={editing}
							seed={chat.id}
							submitLabel="Save"
							onCancel={() => setOpen(false)}
							onSubmit={save}
						/>
					) : wantEdit ? (
						<p className="py-6 text-center text-sm text-muted-foreground">
							Loading…
						</p>
					) : (
						<AgentChoice
							loading={loading}
							onChange={change}
							onDelete={
								onDelete &&
								(() => {
									setOpen(false);
									onDelete();
								})
							}
						/>
					)}
				</DialogContent>
			</Dialog>
		</>
	);
}

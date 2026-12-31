"use client";

import { chatPath } from "@repo/shared/paths";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { BotAvatar } from "@/components/bot-avatar";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import { api, notifyChatsChanged } from "@/lib/api";
import { type AgentFields, AgentForm } from "./agent-form";
import type { Job } from "./job-list";
import { JobPicker } from "./job-picker";

export function NewAgentButton() {
	const router = useRouter();
	const [open, setOpen] = useState(false);
	// A new key per open: the form starts empty even if the dialog stayed mounted.
	const [opens, setOpens] = useState(0);
	const [job, setJob] = useState<Job>();
	const show = useCallback(() => {
		setOpens((n) => n + 1);
		setJob(undefined);
		setOpen(true);
	}, []);
	// Seeds the default face; a new one per open, like the form key.
	const seed = `new-${opens}`;

	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			// Autofill fires keydown events with no key.
			if (e.key?.toLowerCase() !== "k" || !(e.ctrlKey || e.metaKey)) return;
			e.preventDefault();
			show();
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [show]);

	async function create({ title, instructions, avatar }: AgentFields) {
		const res = await api.api.chats
			.$post({
				json: {
					title,
					...(instructions ? { instructions } : {}),
					...(avatar ? { avatar } : {}),
				},
			})
			.catch(() => undefined);
		if (!res?.ok) {
			toast.error("Could not create the chat.");
			return false;
		}
		const { id } = await res.json();
		notifyChatsChanged({
			id,
			title,
			avatar,
			blurb: instructions.slice(0, 80),
			updatedAt: new Date().toISOString(),
		});
		setOpen(false);
		router.push(chatPath(id));
	}

	return (
		<SidebarMenuItem>
			<SidebarMenuButton
				variant="outline"
				tooltip="Hire new teammate"
				className="h-10 rounded-lg bg-card shadow-sm group-data-[collapsible=icon]:[&>div]:size-7!"
				onClick={show}
			>
				{/* A fixed orange face: happy while the hire dialog is open. */}
				<BotAvatar
					chatId="hire"
					avatar="g:controller.ff7a1a"
					size={26}
					live
					mood={open ? "happy" : undefined}
				/>
				<span className="font-medium">Hire new teammate</span>
				<Kbd className="ml-auto font-mono">Ctrl K</Kbd>
			</SidebarMenuButton>
			<Dialog open={open} onOpenChange={setOpen}>
				<DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
					<DialogHeader>
						<DialogTitle>Meet your new agent</DialogTitle>
						<DialogDescription>
							Give it a face and a name. It follows your cursor and shows what
							it's doing.
						</DialogDescription>
					</DialogHeader>
					<JobPicker picked={job} onPick={setJob} />
					<AgentForm
						// A picked job starts the form again, filled in.
						key={`${opens}:${job?.title}`}
						initial={job}
						seed={seed}
						submitLabel="Create"
						onCancel={() => setOpen(false)}
						onSubmit={create}
					/>
				</DialogContent>
			</Dialog>
		</SidebarMenuItem>
	);
}

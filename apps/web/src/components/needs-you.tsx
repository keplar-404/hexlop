"use client";

import { BellIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BotAvatar } from "@/components/bot-avatar";
import { Badge } from "@/components/ui/badge";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "@/components/ui/sheet";
import {
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
} from "@/components/ui/sidebar";
import { useGroups } from "@/features/groups/data";
import { refreshRoutines } from "@/features/routines/data";
import { useDrafts } from "@/features/routines/inbox";
import { RoutineNeeds } from "@/features/routines/routine-needs";
import type { Chat } from "./chat-list";

// Everything waiting on the user in one place: agents with an approval or question open in
// their chat (one click opens it) and routine drafts, approved or cancelled right here.
export function NeedsYou({ chats }: { chats: Chat[] }) {
	const drafts = useDrafts().data?.approvals ?? [];
	const [open, setOpen] = useState(false);
	const router = useRouter();
	const groups = useGroups() ?? [];
	// A chat's count holds its own requests plus its routines' drafts, which are listed apart.
	// Groups open as chats too; they have no routines and show the group's name.
	const waiting = [
		...chats.map((c) => ({
			c,
			n: (c.attention ?? 0) - drafts.filter((d) => d.agentId === c.id).length,
		})),
		...groups.map((g) => ({
			c: { id: g.id, title: g.name, avatar: undefined },
			n: g.attention ?? 0,
		})),
	].filter((x) => x.n > 0);
	const total = waiting.reduce((s, x) => s + x.n, 0) + drafts.length;
	if (!total) return null;
	return (
		<SidebarMenu className="mb-1">
			<SidebarMenuItem>
				<SidebarMenuButton
					tooltip={`Needs you (${total})`}
					onClick={() => setOpen(true)}
					className="font-medium text-primary hover:text-primary"
				>
					<BellIcon />
					<span className="flex-1">Needs you</span>
					<Badge>{total}</Badge>
				</SidebarMenuButton>
			</SidebarMenuItem>
			<Sheet open={open} onOpenChange={setOpen}>
				<SheetContent className="gap-0 overflow-y-auto sm:max-w-md">
					<SheetHeader>
						<SheetTitle>Needs you</SheetTitle>
						<SheetDescription>
							Approvals and questions your agents and routines are waiting on.
						</SheetDescription>
					</SheetHeader>
					<div className="flex flex-col gap-6 px-4 pb-6">
						{waiting.length > 0 && (
							<section className="flex flex-col gap-1">
								<h2 className="mb-1 text-sm font-medium">Waiting in a chat</h2>
								{waiting.map(({ c, n }) => (
									<Link
										key={c.id}
										href={`/dashboard/chat/${c.id}`}
										onClick={() => setOpen(false)}
										className="flex items-center gap-3 rounded-lg border px-3 py-2 text-sm hover:bg-accent"
									>
										<BotAvatar chatId={c.id} avatar={c.avatar} size={28} />
										<span className="min-w-0 flex-1 truncate font-medium">
											{c.title}
										</span>
										<span className="text-xs text-primary">
											{n === 1 ? "1 to answer" : `${n} to answer`} · Open
										</span>
									</Link>
								))}
							</section>
						)}
						<RoutineNeeds
							hideEmpty
							title="Routine drafts"
							approvals={drafts}
							onDecided={() => refreshRoutines()}
							showRun={(a) => {
								setOpen(false);
								router.push(
									`/dashboard/routines/${a.routineId}/runs/${a.chatId}`,
								);
							}}
						/>
					</div>
				</SheetContent>
			</Sheet>
		</SidebarMenu>
	);
}

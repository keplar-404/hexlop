"use client";

import { chatPath } from "@repo/shared/paths";
import { PlusIcon, SquarePenIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { GroupTint, StatusLine, when } from "@/components/chat-row-parts";
import { GroupStack } from "@/components/group-stack";
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
	SidebarGroup,
	SidebarGroupAction,
	SidebarGroupLabel,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarMenuSkeleton,
} from "@/components/ui/sidebar";
import { matchesSearch, useSidebarSearch } from "@/lib/chat-ui";
import { CreateGroupDialog } from "./create-dialog";
import { type GroupItem, useGroups } from "./data";

export function GroupsNav() {
	const list = useGroups();
	const search = useSidebarSearch();
	const shown = list?.filter((g) => matchesSearch(search, g.name));
	const pathname = usePathname();
	const [open, setOpen] = useState(false);
	const [editing, setEditing] = useState<GroupItem>();
	// Searching with no matching group: hide the whole section, heading included.
	if (search.trim() && shown?.length === 0) return null;
	return (
		<SidebarGroup>
			<SidebarGroupLabel className="text-[11px] tracking-wider uppercase">
				Groups
			</SidebarGroupLabel>
			<SidebarGroupAction title="New group" onClick={() => setOpen(true)}>
				<PlusIcon />
				<span className="sr-only">New group</span>
			</SidebarGroupAction>
			<SidebarMenu>
				{!list && (
					<SidebarMenuItem>
						<SidebarMenuSkeleton />
					</SidebarMenuItem>
				)}
				{list?.length === 0 && (
					<SidebarMenuItem className="px-2.5 py-1.5 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
						No groups yet. Press + to put agents in one chat.
					</SidebarMenuItem>
				)}
				{shown?.map((g) => {
					const href = chatPath(g.id);
					return (
						<SidebarMenuItem key={g.id}>
							<ContextMenu>
								<ContextMenuTrigger className="contents">
									<SidebarMenuButton
										size="lg"
										isActive={pathname === href}
										tooltip={g.name}
										render={<Link href={href} />}
										className="h-14 gap-3 px-2.5 group-data-[collapsible=icon]:[&_img]:size-7! group-data-[collapsible=icon]:p-1! group-data-[collapsible=icon]:[&_.hexlop-stack]:[zoom:0.68] group-data-[collapsible=icon]:[&_.hexlop-stack>*:nth-child(n+3)]:hidden group-data-[collapsible=icon]:[&_.hexlop-tile]:size-7! group-data-[collapsible=icon]:[&_svg.hexlop-crown]:hidden relative isolate data-active:bg-transparent"
									>
										<GroupStack
											members={g.admin ? [g.admin, ...g.members] : g.members}
										/>
										<span className="flex min-w-0 flex-1 flex-col gap-0.5 leading-tight">
											<span className="flex items-baseline gap-2">
												<span className="min-w-0 flex-1 truncate font-semibold text-[15px]">
													{g.name}
												</span>
												<span className="mr-[3px] shrink-0 text-[11px] text-muted-foreground">
													{when(g.updatedAt ?? undefined)}
												</span>
											</span>
											<StatusLine attention={g.attention} status={g.status} />
										</span>
										<GroupTint id={g.admin ?? g.members[0] ?? g.id} />
									</SidebarMenuButton>
								</ContextMenuTrigger>
								<ContextMenuContent className="min-w-44">
									<ContextMenuItem onClick={() => setEditing(g)}>
										<SquarePenIcon />
										Edit group
									</ContextMenuItem>
								</ContextMenuContent>
							</ContextMenu>
						</SidebarMenuItem>
					);
				})}
			</SidebarMenu>
			<CreateGroupDialog open={open} onOpenChange={setOpen} />
			<CreateGroupDialog
				open={!!editing}
				onOpenChange={(o) => !o && setEditing(undefined)}
				group={editing}
			/>
		</SidebarGroup>
	);
}

"use client";

import { HOME } from "@repo/shared/paths";
import { SearchIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type * as React from "react";
import { useEffect } from "react";
import { ChatHistory } from "@/components/chat-history";
import { NavUser } from "@/components/nav-user";
import { Glide } from "@/components/ui/glide";
import { Kbd } from "@/components/ui/kbd";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarHeader,
	SidebarInput,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarRail,
	SidebarSeparator,
	useSidebar,
} from "@/components/ui/sidebar";
import { NewAgentButton } from "@/features/agents/new-agent";
import { GroupsNav } from "@/features/groups/groups-nav";
import { setSidebarSearch, useSidebarSearch } from "@/lib/chat-ui";

const MENU_ITEMS =
	"[data-sidebar=menu-button],[data-slot=sidebar-menu-sub-button]";

export function AppSidebar({
	user,
	...props
}: React.ComponentProps<typeof Sidebar> & {
	user: { name: string; email: string; image?: string | null };
}) {
	const { setOpen } = useSidebar();
	const search = useSidebarSearch();
	// "/" jumps to the search box, unless the user is typing somewhere.
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
			const t = e.target as HTMLElement | null;
			if (
				t?.closest(
					"input, textarea, select, [contenteditable=''], [contenteditable=true]",
				)
			)
				return;
			e.preventDefault();
			setOpen(true);
			document.getElementById("chat-search")?.focus();
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [setOpen]);
	return (
		<Sidebar collapsible="icon" {...props}>
			<SidebarHeader>
				<Glide items={MENU_ITEMS} className="bg-sidebar-accent" />
				<SidebarMenu>
					<SidebarMenuItem>
						<SidebarMenuButton
							size="lg"
							tooltip="Hexlop"
							render={<Link href={HOME} />}
						>
							{/* The favicon (app/icon.png), served at /icon.png. */}
							<Image
								src="/icon.png"
								width={28}
								height={28}
								alt=""
								className="size-7 shrink-0 rounded-[6px]"
							/>
							<span className="flex-1 truncate font-bold text-base tracking-tight">
								Hexlop
							</span>
						</SidebarMenuButton>
					</SidebarMenuItem>
					<NewAgentButton />
					<SidebarMenuItem className="hidden group-data-[collapsible=icon]:block">
						<SidebarMenuButton
							tooltip="Search"
							onClick={() => {
								setOpen(true);
								setTimeout(
									() => document.getElementById("chat-search")?.focus(),
									250,
								);
							}}
						>
							<SearchIcon />
							<span>Search</span>
						</SidebarMenuButton>
					</SidebarMenuItem>
				</SidebarMenu>
				<div className="relative group-data-[collapsible=icon]:hidden">
					<SearchIcon className="pointer-events-none absolute top-1/2 left-2 size-4 -translate-y-1/2 text-muted-foreground" />
					<SidebarInput
						id="chat-search"
						type="search"
						placeholder="Search chats, agents…"
						aria-label="Search chats"
						className="px-8 [&::-webkit-search-cancel-button]:hidden"
						value={search}
						onChange={(e) => setSidebarSearch(e.target.value)}
						onKeyDown={(e) => {
							if (e.key !== "Escape") return;
							setSidebarSearch("");
							e.currentTarget.blur();
						}}
					/>
					<Kbd className="absolute top-1/2 right-1.5 -translate-y-1/2 font-mono">
						/
					</Kbd>
				</div>
			</SidebarHeader>
			<SidebarSeparator className="hidden group-data-[collapsible=icon]:block" />
			<SidebarContent className="px-1">
				<Glide items={MENU_ITEMS} className="bg-sidebar-accent" />
				<GroupsNav />
				<SidebarSeparator className="hidden group-data-[collapsible=icon]:block" />
				<ChatHistory />
			</SidebarContent>
			<SidebarFooter className="border-t border-sidebar-border">
				<NavUser user={user} />
			</SidebarFooter>
			<SidebarRail />
		</Sidebar>
	);
}

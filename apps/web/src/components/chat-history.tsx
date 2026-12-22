"use client";

import { LoaderCircleIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { BotAvatar } from "@/components/bot-avatar";
import { Crown } from "@/components/group-stack";
import {
	SidebarGroup,
	SidebarGroupLabel,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarMenuSkeleton,
} from "@/components/ui/sidebar";
import { AgentMenu } from "@/features/agents/edit-agent";
import { api } from "@/lib/api";
import { dropCachedChat, forgetChatCheck } from "@/lib/chat-cache";
import { matchesSearch, useSidebarSearch } from "@/lib/chat-ui";
import { cn } from "@/lib/utils";
import { type Chat, useChatList } from "./chat-list";
import { AgentTint, StatusLine, when } from "./chat-row-parts";
import { NeedsYou } from "./needs-you";

export function ChatHistory() {
	const search = useSidebarSearch();
	const { chats, setChats, loading } = useChatList();
	const [deleting, setDeleting] = useState<ReadonlySet<string>>(new Set());
	const pathname = usePathname();
	const router = useRouter();

	async function remove(chat: Chat) {
		setDeleting((s) => new Set(s).add(chat.id));
		const res = await api.api.chats[":id"]
			.$delete({ param: { id: chat.id } })
			.catch(() => undefined);
		setDeleting((s) => {
			const next = new Set(s);
			next.delete(chat.id);
			return next;
		});
		if (!res?.ok) return;
		void dropCachedChat(chat.id);
		forgetChatCheck(chat.id);
		setChats((c) => c.filter((x) => x.id !== chat.id));
		if (pathname === `/dashboard/chat/${chat.id}`)
			router.push("/dashboard/chat");
	}

	const row = (chat: Chat) => {
		return (
			<SidebarMenuItem key={chat.id}>
				<AgentMenu
					chat={chat}
					onRenamed={(change) =>
						setChats((c) =>
							c.map((x) => (x.id === chat.id ? { ...x, ...change } : x)),
						)
					}
					onDelete={chat.admin ? undefined : () => void remove(chat)}
				>
					<SidebarMenuButton
						size="lg"
						isActive={pathname === `/dashboard/chat/${chat.id}`}
						tooltip={chat.title}
						render={<Link href={`/dashboard/chat/${chat.id}`} />}
						className="h-14 gap-3 px-2.5 group-data-[collapsible=icon]:[&_img]:size-7! group-data-[collapsible=icon]:[&_.k4-stack]:w-7! group-data-[collapsible=icon]:[&_.k4-stack]:overflow-hidden group-data-[collapsible=icon]:[&_.k4-tile]:size-7! group-data-[collapsible=icon]:[&_svg.k4-crown]:hidden relative isolate data-active:bg-transparent"
					>
						<span className="relative shrink-0">
							<BotAvatar chatId={chat.id} avatar={chat.avatar} size={40} />
							{chat.admin && (
								<Crown className="absolute -top-1.5 -right-0.5 w-3.5 rotate-[20deg] drop-shadow" />
							)}
						</span>
						<span className="flex min-w-0 flex-1 flex-col gap-0.5 leading-tight">
							<span className="flex items-baseline gap-2">
								<span
									className={cn(
										"min-w-0 flex-1 truncate font-semibold text-[15px]",
										deleting.has(chat.id) && "shimmer",
									)}
								>
									{/* At most 11 characters; the tooltip has the full name. */}
									{chat.title.length > 11
										? `${chat.title.slice(0, 11).trimEnd()}…`
										: chat.title}
								</span>
								{!!chat.attention && (
									<span
										className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-primary px-1 font-semibold text-[10px] leading-none text-primary-foreground tabular-nums"
										title={`${chat.attention} waiting for you`}
									>
										{chat.attention}
									</span>
								)}
								<span className="mr-[3px] shrink-0 text-[11px] text-muted-foreground">
									{when(chat.updatedAt)}
								</span>
							</span>
							<StatusLine attention={chat.attention} status={chat.status} />
						</span>
						{deleting.has(chat.id) && (
							<LoaderCircleIcon className="animate-spin text-muted-foreground" />
						)}
						<AgentTint chatId={chat.id} avatar={chat.avatar} />
					</SidebarMenuButton>
				</AgentMenu>
			</SidebarMenuItem>
		);
	};
	const shown = chats.filter((c) => matchesSearch(search, c.title, c.blurb));
	return (
		<SidebarGroup>
			<NeedsYou chats={chats} />
			<SidebarGroupLabel className="text-[11px] tracking-wider uppercase">
				Agents
			</SidebarGroupLabel>
			<SidebarMenu>
				{loading &&
					[0, 1, 2, 3, 4].map((i) => (
						<SidebarMenuItem key={i}>
							<SidebarMenuSkeleton />
						</SidebarMenuItem>
					))}
				{/* The Admin is a card like the others, pinned first. */}
				{shown.filter((c) => c.admin).map(row)}
				{shown.filter((c) => !c.admin).map(row)}
				{!loading && search.trim() && !shown.length && (
					<p className="px-2.5 py-2 text-xs text-muted-foreground">
						No agents match "{search.trim()}".
					</p>
				)}
			</SidebarMenu>
		</SidebarGroup>
	);
}

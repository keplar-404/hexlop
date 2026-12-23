"use client";

import {
	BrainIcon,
	LayoutGridIcon,
	LogOutIcon,
	MailIcon,
	SettingsIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { SettingsDialog } from "@/components/settings-dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Glide } from "@/components/ui/glide";
import {
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	useSidebar,
} from "@/components/ui/sidebar";
import { useSettingsOpener } from "@/components/use-settings-opener";
import { type User, UserAvatar } from "@/components/user-avatar";
import { UsageGlance } from "@/features/credits/glance";
import { PlanBadge } from "@/features/credits/plan-badge";
import { PURCHASES } from "@/features/credits/plan-history";
import { dropApps } from "@/lib/apps-store";
import { authClient, forgetToken } from "@/lib/auth-client";
import { clearChatCache } from "@/lib/chat-cache";

export function NavUser({ user }: { user: User }) {
	const { isMobile } = useSidebar();
	const router = useRouter();
	const {
		open: settingsOpen,
		setOpen: setSettingsOpen,
		start,
		openSettings,
	} = useSettingsOpener();
	const logOut = async () => {
		await clearChatCache();
		sessionStorage.clear(); // saved usage and file links belong to this account
		dropApps();
		localStorage.removeItem(PURCHASES);
		await authClient.signOut();
		forgetToken();
		router.push("/login");
		router.refresh();
	};
	const avatar = <UserAvatar user={user} />;
	const who = (
		<div className="grid flex-1 text-left text-sm leading-tight">
			<span className="truncate font-medium">{user.name}</span>
			<span className="truncate text-xs">{user.email}</span>
		</div>
	);
	return (
		<SidebarMenu>
			<SidebarMenuItem>
				<SidebarMenuButton
					tooltip="Contact us"
					onClick={openSettings("contact")}
				>
					<MailIcon />
					<span>Contact us</span>
				</SidebarMenuButton>
			</SidebarMenuItem>
			<SidebarMenuItem className="flex items-center gap-0.5">
				<DropdownMenu>
					<DropdownMenuTrigger
						render={
							<SidebarMenuButton
								size="lg"
								className="min-w-0 flex-1 aria-expanded:bg-muted"
							/>
						}
					>
						{avatar}
						<div className="grid flex-1 text-left text-sm leading-tight">
							<span className="truncate font-medium">{user.name}</span>
							<PlanBadge className="mt-0.5 h-4 w-fit px-1.5 text-[10px]" />
						</div>
					</DropdownMenuTrigger>
					<DropdownMenuContent
						className="w-fit"
						side={isMobile ? "bottom" : "right"}
						align="end"
						sideOffset={4}
					>
						<Glide items="[role^=menuitem]" />
						<DropdownMenuGroup>
							<DropdownMenuLabel className="p-0 font-normal">
								<div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
									{avatar}
									{who}
								</div>
							</DropdownMenuLabel>
						</DropdownMenuGroup>
						<DropdownMenuSeparator />
						<DropdownMenuGroup>
							<DropdownMenuItem onClick={openSettings("apps")}>
								<LayoutGridIcon />
								Connected apps
							</DropdownMenuItem>
							<DropdownMenuItem onClick={openSettings("memory")}>
								<BrainIcon />
								Memory
							</DropdownMenuItem>
							<DropdownMenuItem onClick={openSettings("account")}>
								<SettingsIcon />
								Settings
							</DropdownMenuItem>
						</DropdownMenuGroup>
						<DropdownMenuSeparator />
						<DropdownMenuItem onClick={logOut}>
							<LogOutIcon />
							Log out
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
				<UsageGlance />
				<SettingsDialog
					open={settingsOpen}
					onOpenChange={setSettingsOpen}
					user={user}
					onLogOut={logOut}
					start={start}
				/>
			</SidebarMenuItem>
		</SidebarMenu>
	);
}

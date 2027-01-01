"use client";

import { cn } from "cn";
import { SettingsIcon } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import { getApps } from "@/components/chat/prompt-sources";
import { AccountSettings } from "@/components/settings/account";
import { AppsSettings } from "@/components/settings/apps";
import { BusinessSettings } from "@/components/settings/business";
import { ContactSettings } from "@/components/settings/contact";
import { SectionHead } from "@/components/settings/layout";
import { McpSettings } from "@/components/settings/mcp";
import { MemorySettings } from "@/components/settings/memory";
import { MessagingSettings } from "@/components/settings/messaging";
import { ProvidersSettings } from "@/components/settings/providers";
import { RecordsSettings } from "@/components/settings/records";
import { GROUPS, type Section } from "@/components/settings/sections";
import { useSettingsUrl } from "@/components/settings/settings-url";
import { SkillsSettings } from "@/components/settings/skills";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Glide } from "@/components/ui/glide";
import { Separator } from "@/components/ui/separator";
import type { User } from "@/components/user-avatar";
import { ResourceMonitor } from "@/features/computer/resource-monitor";
import { PlanSettings } from "@/features/credits/plan";
import { FilesSettings } from "@/features/library/files-settings";

export function SettingsDialog({
	open,
	onOpenChange,
	user,
	onLogOut,
	start = "account",
}: {
	start?: Section;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	user: User;
	onLogOut: () => void;
}) {
	const [section, setSection] = useState<Section>(start);
	useEffect(() => {
		if (!open) return;
		setSection(start);
		// Read ahead, so Connected apps opens filled.
		getApps({ q: "", status: "all" }).catch(() => {});
	}, [open, start]);
	useSettingsUrl(open, section);
	const current = useRef<HTMLButtonElement>(null);
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			{/* Focus the open section, not the first: on a phone that also scrolls the strip to it. */}
			<DialogContent
				initialFocus={current}
				className="flex h-[min(44rem,calc(100dvh-2rem))] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl"
			>
				<header className="flex h-14 shrink-0 items-center gap-2.5 border-b px-5">
					<span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
						<SettingsIcon className="size-4" />
					</span>
					<DialogTitle className="text-base">Settings</DialogTitle>
				</header>
				<div className="flex min-h-0 flex-1 flex-col md:flex-row">
					<nav
						aria-label="Settings sections"
						className="flex shrink-0 flex-col gap-3 border-b bg-muted/30 p-3 md:w-60 md:border-r md:border-b-0"
					>
						<div className="-m-1 flex gap-1 overflow-x-auto p-1 md:flex-col md:overflow-visible">
							<Glide items="[data-glide-item]" />
							{GROUPS.map((g, i) => (
								<Fragment key={g.label}>
									{i > 0 && <Separator className="my-2 hidden md:block" />}
									<p className="hidden px-2.5 pt-1 pb-1 text-[11px] font-medium tracking-wider text-muted-foreground uppercase md:block">
										{g.label}
									</p>
									{g.items.map((s) => (
										<button
											key={s.id}
											ref={section === s.id ? current : undefined}
											type="button"
											data-glide-item
											aria-current={section === s.id ? "page" : undefined}
											onClick={() => setSection(s.id)}
											className={cn(
												"flex h-9 shrink-0 items-center gap-2.5 rounded-md px-2.5 text-sm text-muted-foreground transition-colors [&_svg]:size-4",
												section === s.id &&
													"bg-neutral-900 font-medium text-white shadow-xs ring-1 ring-border dark:bg-background dark:text-foreground",
											)}
										>
											<s.icon />
											{s.label}
										</button>
									))}
								</Fragment>
							))}
						</div>
					</nav>
					<div className="@container flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto p-5 md:p-8">
						{open && section === "account" && (
							<AccountSettings user={user} onLogOut={onLogOut} />
						)}
						{open && section === "plan" && <PlanSettings Head={SectionHead} />}
						{open && section === "business" && <BusinessSettings />}
						{open && section === "records" && <RecordsSettings />}
						{open && section === "memory" && <MemorySettings />}
						{open && section === "files" && <FilesSettings />}
						{open && section === "apps" && <AppsSettings />}
						{open && section === "messaging" && <MessagingSettings />}
						{open && section === "monitor" && (
							<ResourceMonitor Head={SectionHead} />
						)}
						{open && section === "skills" && <SkillsSettings />}
						{open && section === "mcp" && <McpSettings />}
						{open && section === "providers" && <ProvidersSettings />}
						{open && section === "contact" && <ContactSettings />}
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
}

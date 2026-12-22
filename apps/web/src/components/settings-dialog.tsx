"use client";

import { cn } from "cn";
import {
	BrainIcon,
	CpuIcon,
	CreditCardIcon,
	LayoutGridIcon,
	PaletteIcon,
	PlugIcon,
	SettingsIcon,
	SparklesIcon,
	UserIcon,
} from "lucide-react";
import { Fragment, useEffect, useState } from "react";
import {
	AccountSettings,
	AppearanceSettings,
} from "@/components/settings/account";
import { AppsSettings } from "@/components/settings/apps";
import { SectionHead } from "@/components/settings/layout";
import { McpSettings } from "@/components/settings/mcp";
import { MemorySettings } from "@/components/settings/memory";
import { ProvidersSettings } from "@/components/settings/providers";
import { SkillsSettings } from "@/components/settings/skills";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Glide } from "@/components/ui/glide";
import { Separator } from "@/components/ui/separator";
import { PlanSettings } from "@/features/credits/plan";

type User = { name: string; email: string; image?: string | null };

// Add a section to GROUPS and a case below.
const GROUPS = [
	{
		label: "You",
		items: [
			{ id: "account", label: "Account", icon: UserIcon },
			{ id: "appearance", label: "Appearance", icon: PaletteIcon },
			{ id: "plan", label: "Plan & usage", icon: CreditCardIcon },
		],
	},
	{
		label: "Assistant",
		items: [
			{ id: "memory", label: "Memory", icon: BrainIcon },
			{ id: "apps", label: "Connected apps", icon: LayoutGridIcon },
			{ id: "skills", label: "Skills", icon: SparklesIcon },
			{ id: "mcp", label: "Custom connectors", icon: PlugIcon },
			{ id: "providers", label: "Model providers", icon: CpuIcon },
		],
	},
] as const;
export type Section = (typeof GROUPS)[number]["items"][number]["id"];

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
		if (open) setSection(start);
	}, [open, start]);
	const groups = GROUPS;
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="flex h-[min(44rem,calc(100dvh-2rem))] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl">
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
						<div className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
							<Glide items="[data-glide-item]" />
							{groups.map((g, i) => (
								<Fragment key={g.label}>
									{i > 0 && <Separator className="my-2 hidden md:block" />}
									<p className="hidden px-2.5 pt-1 pb-1 text-[11px] font-medium tracking-wider text-muted-foreground uppercase md:block">
										{g.label}
									</p>
									{g.items.map((s) => (
										<button
											key={s.id}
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
					<div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto p-5 md:p-8">
						{open && section === "account" && (
							<AccountSettings user={user} onLogOut={onLogOut} />
						)}
						{open && section === "appearance" && <AppearanceSettings />}
						{open && section === "plan" && <PlanSettings Head={SectionHead} />}
						{open && section === "memory" && <MemorySettings />}
						{open && section === "apps" && <AppsSettings />}
						{open && section === "skills" && <SkillsSettings />}
						{open && section === "mcp" && <McpSettings />}
						{open && section === "providers" && <ProvidersSettings />}
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
}

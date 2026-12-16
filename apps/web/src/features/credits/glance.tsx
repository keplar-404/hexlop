"use client";

import { cn } from "cn";
import {
	ArrowRightIcon,
	ImageIcon,
	MessageSquareIcon,
	MonitorIcon,
} from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { Blocks, Dots } from "./dots";
import { Extra } from "./extra";
import {
	type Kind,
	openSettings,
	spentOn,
	spentToday,
	spentTotal,
	usedOf,
	useUsage,
} from "./usage";

export const KINDS: { id: Kind; label: string; icon: typeof ImageIcon }[] = [
	{ id: "chat", label: "Chat", icon: MessageSquareIcon },
	{ id: "computer", label: "Computer", icon: MonitorIcon },
	{ id: "media", label: "Media", icon: ImageIcon },
];
export const day = (iso: string) =>
	new Date(iso).toLocaleDateString(undefined, {
		month: "short",
		day: "numeric",
	});

// A ring of credits left beside the user card; opens a quick glance.
export function UsageGlance() {
	const { usage, refresh } = useUsage();
	const [open, setOpen] = useState(false);
	if (!usage) return null;
	// Fills as credits are used, like the meters.
	const share = Math.max(0, Math.min(1, usedOf(usage) / usage.grant));
	const low = usage.left <= usage.grant * 0.1;
	return (
		<Popover
			open={open}
			onOpenChange={(o) => {
				setOpen(o);
				if (o) refresh();
			}}
		>
			<PopoverTrigger
				aria-label={`${usage.left.toLocaleString()} credits left`}
				title={`${usage.left.toLocaleString()} credits left`}
				className="flex size-8 shrink-0 items-center justify-center rounded-md hover:bg-muted group-data-[collapsible=icon]:hidden"
			>
				<svg viewBox="0 0 20 20" className="size-5 -rotate-90" aria-hidden>
					<circle
						cx="10"
						cy="10"
						r="8"
						className="fill-none stroke-muted-foreground/25"
						strokeWidth="2.5"
					/>
					<circle
						cx="10"
						cy="10"
						r="8"
						pathLength={1}
						strokeDasharray={`${share} 1`}
						strokeLinecap="round"
						strokeWidth="2.5"
						className={
							low ? "fill-none stroke-destructive" : "fill-none stroke-primary"
						}
					/>
				</svg>
			</PopoverTrigger>
			<PopoverContent side="top" align="start" className="w-72 gap-3 p-4">
				<div className="flex items-baseline justify-between">
					<span className="text-sm font-medium">Credits</span>
					<span className="text-sm">
						<b className="font-semibold">
							{Math.max(0, usage.monthly).toLocaleString()}
						</b>
						<span className="text-muted-foreground">
							{" "}
							/ {usage.grant.toLocaleString()}
						</span>
					</span>
				</div>
				<Dots value={usedOf(usage)} max={usage.grant} count={44} />
				<div className="flex flex-col gap-2 border-t pt-3">
					<span className="text-xs text-muted-foreground">Usage</span>
					{KINDS.map((k) => (
						<div key={k.id} className="flex items-center gap-2 text-xs">
							<k.icon className="size-3.5 text-muted-foreground" />
							<span className="w-16 font-mono uppercase text-muted-foreground">
								{k.label}
							</span>
							<Blocks
								value={spentOn(usage, k.id)}
								today={spentToday(usage, k.id)}
								max={spentTotal(usage)}
								count={20}
								className="flex-1"
							/>
							<span className="w-10 text-right font-medium tabular-nums">
								{spentOn(usage, k.id).toLocaleString()}
							</span>
						</div>
					))}
				</div>
				<Extra usage={usage} compact />
				<div className="flex items-center justify-between border-t pt-3 text-xs">
					<span className="text-muted-foreground">
						Refills {day(usage.periodEnd)}
					</span>
					<button
						type="button"
						className="flex items-center gap-1 text-primary hover:underline"
						onClick={() => {
							setOpen(false);
							openSettings("plan");
						}}
					>
						Details <ArrowRightIcon className="size-3.5" />
					</button>
				</div>
			</PopoverContent>
		</Popover>
	);
}

// Each plan has its own look; Premium gets a moving sheen (plan-premium in globals.css).
const PLAN_LOOK = {
	basic: "",
	standard: "plan-standard border-transparent",
	premium: "plan-premium border-transparent text-white",
} as const;

export function PlanBadge({ className }: { className?: string }) {
	const { usage } = useUsage();
	const plan = usage?.plan ?? "basic";
	return (
		<Badge variant="secondary" className={cn(className, PLAN_LOOK[plan])}>
			{usage ? usage.plans[plan].name : "Basic"}
		</Badge>
	);
}

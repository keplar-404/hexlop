"use client";

import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { useUsage } from "./usage";

// Each plan has its own look; Premium gets a moving sheen (plan-premium in globals.css).
const PLAN_LOOK = {
	basic: "",
	starter: "",
	standard: "plan-standard border-transparent",
	premium: "plan-premium border-transparent text-white",
} as const;

export function PlanBadge({ className }: { className?: string }) {
	const { usage } = useUsage();
	const plan = usage?.plan ?? "basic";
	return (
		<Badge variant="secondary" className={cn(className, PLAN_LOOK[plan])}>
			{usage ? usage.plans[plan].name : "No plan"}
		</Badge>
	);
}

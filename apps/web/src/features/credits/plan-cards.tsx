"use client";

import { planPower } from "@repo/shared/computer-sizes";
import { type PaidPlan, TAX_NOTE } from "@repo/shared/credits";
import { cn } from "cn";
import { CheckIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PackAction, PlanChange, PlanNote } from "@/features/billing/billing";
import { PlanAction } from "@/features/billing/plan-actions";
import type { Usage } from "./usage";

const PERKS: Record<PaidPlan, string> = {
	starter: "For light use and getting started",
	standard: "For daily work with agents and the computer",
	premium: "For heavy computer and media use",
};

const PLAN_IDS = Object.keys(PERKS) as PaidPlan[];

// Plan & usage: the plans with their prices and Upgrade buttons, and the credit pack.
export function PlanCards({ usage }: { usage: Usage }) {
	return (
		<>
			<PlanChange usage={usage} />
			<div className="grid gap-3 @lg:grid-cols-3">
				{PLAN_IDS.map((id) => {
					const p = usage.plans[id];
					const current = id === usage.plan;
					return (
						<div
							key={id}
							className={cn(
								"flex flex-col gap-1 rounded-xl border bg-card p-4",
								id === "premium" &&
									"orbit-border border-primary/30 shadow-[0_0_24px_-8px] shadow-primary/40",
							)}
						>
							<p className="text-sm font-medium">{p.name}</p>
							<p className="text-2xl font-semibold">
								${p.price}
								<span className="text-sm font-normal text-muted-foreground">
									{" "}
									/ mo
								</span>
							</p>
							<p className="text-xs text-muted-foreground">
								{p.credits.toLocaleString()} credits / mo
							</p>
							<p className="text-xs text-muted-foreground">{planPower(id)}</p>
							<p className="mb-3 text-xs text-muted-foreground">{PERKS[id]}</p>
							<div className="mt-auto">
								{current && (
									<>
										<PlanNote />
										<Button
											size="sm"
											variant="outline"
											className="mb-2 w-full"
											disabled
										>
											<CheckIcon /> Current plan
										</Button>
									</>
								)}
								<PlanAction target={id} usage={usage} />
							</div>
						</div>
					);
				})}
			</div>
			<p className="mt-3 text-xs text-muted-foreground">
				Use credits on any feature. On every plan, chat on your own AI keys
				costs 0 credits. {TAX_NOTE}
			</p>
			<div className="mt-3 flex items-center justify-between gap-4 rounded-xl border bg-card p-4">
				<div>
					<p className="text-sm font-medium">
						Credit pack: {usage.pack.credits.toLocaleString()} credits for $
						{usage.pack.price}
					</p>
					<p className="text-xs text-muted-foreground">
						Use them on any feature. They never expire and are used after your
						plan's.
					</p>
				</div>
				<div className="w-32 shrink-0">
					<PackAction />
				</div>
			</div>
		</>
	);
}

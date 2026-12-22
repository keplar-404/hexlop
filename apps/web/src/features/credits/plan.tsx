"use client";

import { useEffect } from "react";
import { CancelPlan } from "@/features/billing/cancel-plan"; // billing module
import { PlanCards } from "./plan-cards";
import { Purchases } from "./plan-history";
import { UsageCard } from "./plan-usage";
import { useUsage } from "./usage";

const Label = ({ children, title }: { children: string; title?: string }) => (
	<div className="mb-3">
		<p className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
			{children}
		</p>
		{title && <p className="mt-0.5 font-semibold">{title}</p>}
	</div>
);

// Settings > Plan & usage: balance, plans and history on one page.
export function PlanSettings({
	Head,
}: {
	Head: (p: { title: string; children: string }) => React.ReactNode;
}) {
	const { usage, refresh } = useUsage();
	// biome-ignore lint/correctness/useExhaustiveDependencies: once on open
	useEffect(refresh, []);
	return (
		<>
			<Head title="Plan & usage">
				Manage your subscription, credit usage and billing history.
			</Head>
			{!usage ? (
				<p className="text-sm text-muted-foreground">Loading…</p>
			) : (
				<div className="flex flex-col gap-7">
					<section>
						<Label>Usage</Label>
						<UsageCard usage={usage} />
					</section>

					<section>
						<Label title="Current plans & upgrades">Plan</Label>
						<PlanCards usage={usage} />
					</section>

					<section>
						<Label title="Purchase history">Billing</Label>
						<Purchases usage={usage} />
						<CancelPlan usage={usage} />
					</section>
				</div>
			)}
		</>
	);
}

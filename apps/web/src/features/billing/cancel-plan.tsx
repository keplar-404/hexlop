"use client";

import type { Usage } from "@/features/credits/usage";
import { date, useBilling } from "./billing-data";
import { ChangeButton } from "./plan-actions";

// Under Billing: cancel the subscription (it ends at the period end; nothing is refunded).
export function CancelPlan({ usage }: { usage: Usage }) {
	const billing = useBilling();
	const sub = billing?.subscription;
	if (!billing?.ready || !sub || sub.cancelAtPeriodEnd) return null;
	const name = usage.plans[sub.plan].name;
	return (
		<div className="mt-3 flex items-center justify-between gap-4 rounded-xl border bg-card p-4">
			<div>
				<p className="text-sm font-medium">Cancel subscription</p>
				<p className="text-xs text-muted-foreground">
					{name} stays active until {date(sub.periodEnd)}, then your plan ends.
					Payments already made aren't refunded.
				</p>
			</div>
			<ChangeButton
				plan="basic"
				label="Cancel subscription"
				variant="destructive"
				message={`You'll keep ${name} and its credits until ${date(sub.periodEnd)}. Then your plan ends and your agents stop, unless you have bought credits left. Payments already made aren't refunded.`}
				done={`Cancelled. You keep ${name} until ${date(sub.periodEnd)}.`}
			/>
		</div>
	);
}

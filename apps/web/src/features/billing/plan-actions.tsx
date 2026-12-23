"use client";

import type { PaidPlan } from "@repo/shared/credits";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import type { Usage } from "@/features/credits/usage";
import { Buy } from "@/features/payments/buy";
import { api, errorOf } from "@/lib/api";
import {
	goToCheckout,
	type Plan,
	refresh,
	toCheckout,
	useBilling,
} from "./billing-data";
import { CheckoutButton } from "./checkout-button";

// A plan card's button: Upgrade, for plans above the current one only (no downgrades: cancel instead).
// Straight to the checkout, which shows the price: the full price, and a new month starts.
export function PlanAction({ target, usage }: { target: Plan; usage: Usage }) {
	const billing = useBilling();
	if (!billing) return <Button size="sm" className="w-full" disabled />;
	const sub = billing.subscription;
	const now = sub?.plan ?? usage.plan;
	if (usage.plans[target].price <= usage.plans[now].price) return null;
	const label = now === "basic" ? "Choose" : "Upgrade";
	if (!billing.ready) return <Buy item={target} label={label} />;
	if (!billing.plans.includes(target))
		return (
			<Button size="sm" className="w-full" disabled>
				Not available
			</Button>
		);
	return (
		<CheckoutButton
			label={label}
			variant="secondary"
			disabled={billing.blocked}
			go={async () =>
				sub
					? toCheckout(
							await api.api.billing.change
								.$post({ json: { plan: target } })
								.catch(() => undefined),
						)
					: goToCheckout(target as PaidPlan)
			}
		/>
	);
}

// Cancel at period end (plan "basic"), or undo that (the current plan), after a confirm.
export function ChangeButton({
	plan,
	label,
	message,
	done,
	variant = "outline",
}: {
	plan: Plan;
	label: string;
	message: string;
	done: string;
	variant?: "outline" | "destructive";
}) {
	const [confirm, setConfirm] = useState(false);
	const [busy, setBusy] = useState(false);
	async function act() {
		if (busy) return;
		setBusy(true);
		const r = await api.api.billing.change
			.$post({ json: { plan } })
			.catch(() => undefined);
		setBusy(false);
		if (!r?.ok)
			return void toast.error(await errorOf(r, "Could not change your plan."));
		setConfirm(false);
		toast.success(done);
		refresh();
	}
	return (
		<>
			<Button
				size="sm"
				variant={variant}
				onClick={() => setConfirm(true)}
				className="shrink-0 cursor-pointer"
			>
				{label}
			</Button>
			<Dialog open={confirm} onOpenChange={setConfirm}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>{label}</DialogTitle>
						<DialogDescription>{message}</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button variant="outline" onClick={() => setConfirm(false)}>
							Not now
						</Button>
						<Button disabled={busy} onClick={() => void act()}>
							{busy ? "Working…" : "Confirm"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	);
}

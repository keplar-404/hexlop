"use client";

import { useRef, useState } from "react";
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

// A plan card's button: Upgrade, for plans above the current one only (no downgrades: cancel instead).
// Straight to the checkout, which shows the price: the full price, and a new month starts.
export function PlanAction({ target, usage }: { target: Plan; usage: Usage }) {
	const billing = useBilling();
	const [busy, setBusy] = useState(false);
	const going = useRef(false); // a double click fires before `busy` re-renders
	if (!billing) return <Button size="sm" className="w-full" disabled />;
	const sub = billing.subscription;
	const now = sub?.plan ?? usage.plan;
	if (usage.plans[target].price <= usage.plans[now].price) return null;
	if (!billing.ready) return <Buy item={target} label="Upgrade" />;

	async function act() {
		if (going.current) return;
		going.current = true;
		setBusy(true);
		try {
			if (!sub)
				return void (await goToCheckout(target as "standard" | "premium"));
			await toCheckout(
				await api.api.billing.change
					.$post({ json: { plan: target } })
					.catch(() => undefined),
			);
		} finally {
			going.current = false;
			setBusy(false);
		}
	}
	return (
		<Button
			size="sm"
			variant="secondary"
			disabled={busy || billing.blocked}
			onClick={() => void act()}
			className="w-full cursor-pointer"
		>
			{busy ? "Opening checkout…" : "Upgrade"}
		</Button>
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

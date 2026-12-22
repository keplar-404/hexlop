"use client";
// Billing module (web): checkout buttons (Upgrade only: no downgrades), cancel with a clear confirm, and the
// landing back from the provider's checkout. Credits only move when the provider's webhook arrives.
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { openSettings, type Usage } from "@/features/credits/usage";
import { Buy } from "@/features/payments/buy"; // test payments module: the fallback without a provider
import {
	date,
	goToCheckout,
	type Plan,
	refresh,
	useBilling,
} from "./billing-data";
import { ChangeButton } from "./plan-actions";

export function PackAction() {
	const billing = useBilling();
	const [busy, setBusy] = useState(false);
	if (!billing) return <Button size="sm" className="w-full" disabled />;
	if (!billing.ready) return <Buy item="pack" label="Buy" quiet />;
	return (
		<Button
			size="sm"
			variant="outline"
			disabled={busy || billing.blocked}
			onClick={async () => {
				if (busy) return;
				setBusy(true);
				await goToCheckout("pack");
				setBusy(false);
			}}
			className="w-full cursor-pointer"
		>
			{busy ? "Opening…" : "Buy"}
		</Button>
	);
}

// Under the current plan: when it renews (a pending change shows in PlanChange instead).
export function PlanNote() {
	const sub = useBilling()?.subscription;
	if (!sub || sub.cancelAtPeriodEnd || sub.scheduledPlan) return null;
	return (
		<p className="mb-2 text-xs text-muted-foreground">
			Renews on {date(sub.periodEnd)}.
		</p>
	);
}

// Above the cards, only while a cancellation (or an older scheduled switch) is pending: what happens,
// when, and the undo.
export function PlanChange({ usage }: { usage: Usage }) {
	const sub = useBilling()?.subscription;
	if (!sub || !(sub.cancelAtPeriodEnd || sub.scheduledPlan)) return null;
	const now = usage.plans[sub.plan].name;
	const next = sub.cancelAtPeriodEnd
		? "Basic (free)"
		: usage.plans[sub.scheduledPlan as Plan].name;
	return (
		<div className="mb-3 flex items-center justify-between gap-4 rounded-xl border border-primary/30 bg-primary/5 p-4">
			<p className="text-sm">
				You're on <strong>{now}</strong> until {date(sub.periodEnd)}. Then you
				move to <strong>{next}</strong>.
			</p>
			<ChangeButton
				plan={sub.plan}
				label={sub.cancelAtPeriodEnd ? "Don't cancel" : "Don't switch"}
				message={`You'll stay on ${now} and it will renew on ${date(sub.periodEnd)}.`}
				done="Your plan will keep renewing."
			/>
		</div>
	);
}

// Back from the checkout (?billing=paid): say so, open Plan & usage, and re-read until the webhook lands.
export function PaidReturn() {
	useEffect(() => {
		const url = new URL(window.location.href);
		const q = url.searchParams;
		// Whop replaces our ?billing=paid with its own query (checkout_status=success, receipt_id, ...).
		if (q.get("billing") !== "paid" && q.get("checkout_status") !== "success")
			return;
		for (const k of [
			"billing",
			"checkout_status",
			"status",
			"receipt_id",
			"payment_id",
			"state_id",
		])
			q.delete(k);
		// Native: Next patches history.replaceState and would navigate.
		History.prototype.replaceState.call(
			window.history,
			window.history.state,
			"",
			url,
		);
		toast.success("Payment received. Adding your credits…");
		openSettings("plan");
		// ponytail: fixed re-reads over ~30 s; push the balance to the page if webhooks lag more.
		const timers = [2, 5, 10, 20, 30].map((s) => setTimeout(refresh, s * 1000));
		return () => timers.forEach(clearTimeout);
	}, []);
	return null;
}

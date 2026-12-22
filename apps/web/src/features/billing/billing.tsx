"use client";
// Billing module (web): checkout buttons (Upgrade only: no downgrades), cancel with a clear confirm, and the
// landing back from the provider's checkout. Credits only move when the provider's webhook arrives.
import { useEffect, useRef, useState } from "react";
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
import {
	openSettings,
	refreshUsage,
	type Usage,
} from "@/features/credits/usage";
import { Buy } from "@/features/payments/buy"; // test payments module: the fallback without a provider
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

type Plan = Usage["plan"];
type Billing = {
	ready: boolean;
	blocked: boolean;
	subscription: {
		plan: Plan;
		periodEnd: string | null;
		cancelAtPeriodEnd: boolean;
		scheduledPlan: Plan | null;
	} | null;
};

const EVENT = "k4:billing";
let cache: Promise<Billing | null> | undefined;
const load = (force = false) => {
	if (!cache || force)
		cache = api.api.billing
			.$get()
			.then((r) => (r.ok ? (r.json() as Promise<Billing>) : null))
			.catch(() => null);
	void cache.then(() => window.dispatchEvent(new Event(EVENT)));
	return cache;
};
const refresh = () => {
	void load(true);
	refreshUsage();
};

export function useBilling() {
	const [b, setB] = useState<Billing | null>(null);
	useEffect(() => {
		const read = () => void cache?.then(setB);
		window.addEventListener(EVENT, read);
		void load().then(setB);
		return () => window.removeEventListener(EVENT, read);
	}, []);
	return b;
}

const date = (iso?: string | null) =>
	iso
		? new Date(iso).toLocaleDateString(undefined, {
				month: "short",
				day: "numeric",
			})
		: "the end of this period";

async function goToCheckout(item: "standard" | "premium" | "pack") {
	const r = await api.api.billing.checkout
		.$post({ json: { item } })
		.catch(() => undefined);
	const body = (await r?.json().catch(() => null)) as {
		url?: string;
		error?: string;
	} | null;
	if (!r?.ok || !body?.url)
		return void toast.error(body?.error ?? "Could not open the checkout.");
	window.location.assign(body.url); // same tab
}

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
			const r = await api.api.billing.change
				.$post({ json: { plan: target } })
				.catch(() => undefined);
			const body = (await r?.json().catch(() => null)) as {
				error?: string;
				url?: string;
			} | null;
			if (!r?.ok || !body?.url)
				return void toast.error(body?.error ?? "Could not open the checkout.");
			window.location.assign(body.url);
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
function ChangeButton({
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
		const body = (await r?.json().catch(() => null)) as {
			error?: string;
		} | null;
		setBusy(false);
		if (!r?.ok)
			return void toast.error(body?.error ?? "Could not change your plan.");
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
					{name} stays active until {date(sub.periodEnd)}, then you move to
					Basic. Payments already made aren't refunded.
				</p>
			</div>
			<ChangeButton
				plan="basic"
				label="Cancel subscription"
				variant="destructive"
				message={`You'll keep ${name} and its credits until ${date(sub.periodEnd)}. Then your subscription ends and you move to Basic (1,000 credits a month). Payments already made aren't refunded.`}
				done={`Cancelled. You keep ${name} until ${date(sub.periodEnd)}.`}
			/>
		</div>
	);
}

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

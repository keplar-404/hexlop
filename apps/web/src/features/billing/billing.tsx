"use client";
// Billing module (web): checkout buttons, plan changes with a clear confirm message, and the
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

// One plan card's button: checkout, upgrade now, switch or cancel at period end, or keep.
export function PlanAction({ target, usage }: { target: Plan; usage: Usage }) {
	const billing = useBilling();
	const [confirm, setConfirm] = useState(false);
	const [busy, setBusy] = useState(false);
	const going = useRef(false); // a double click fires before `busy` re-renders
	if (!billing) return <Button size="sm" className="w-full" disabled />;
	const sub = billing.subscription;
	const higher = usage.plans[target].price > usage.plans[usage.plan].price;
	if (!billing.ready)
		return <Buy item={target} label={higher ? "Upgrade" : "Switch"} />;
	const now = sub?.plan ?? usage.plan;
	const pending = sub && (sub.cancelAtPeriodEnd || sub.scheduledPlan);
	// The current plan's card: "Keep my plan" undoes a scheduled switch or cancellation.
	if (target === now && !pending) return null;
	const keep = target === now;
	// No subscription to end: Basic needs no button (only reachable after a test-payments plan).
	if (!sub && target === "basic") return null;
	// Already where this card leads at the period end.
	if (
		(target === "basic" && sub?.cancelAtPeriodEnd) ||
		(sub?.scheduledPlan === target && !sub.cancelAtPeriodEnd)
	)
		return (
			<Button size="sm" variant="outline" className="w-full" disabled>
				From {date(sub?.periodEnd)}
			</Button>
		);

	const days = sub?.periodEnd
		? Math.max(0, (Date.parse(sub.periodEnd) - Date.now()) / 86_400_000)
		: 30;
	const share = Math.min(1, days / 30);
	const message = keep
		? `You'll stay on ${usage.plans[now].name} and it will renew on ${date(sub?.periodEnd)}.`
		: !sub
			? ""
			: target === "basic"
				? `You'll keep ${usage.plans[now].name} until ${date(sub.periodEnd)}. Then you move to Basic (1,000 credits a month). Payments already made aren't refunded.`
				: higher
					? `${usage.plans[target].name} starts now. You'll pay about $${((usage.plans[target].price - usage.plans[now].price) * share).toFixed(2)} today for the rest of this period and get about ${Math.round((usage.plans[target].credits - usage.plans[now].credits) * share).toLocaleString()} more credits. It renews on ${date(sub.periodEnd)} at $${usage.plans[target].price}. If an immediate charge isn't possible, you switch on ${date(sub.periodEnd)} instead, with nothing charged today.`
					: `You'll keep ${usage.plans[now].name} until ${date(sub.periodEnd)}, then switch to ${usage.plans[target].name}. Payments already made aren't refunded.`;

	async function act() {
		if (going.current) return;
		going.current = true;
		setBusy(true);
		try {
			if (!sub) {
				if (target !== "basic") await goToCheckout(target);
				return;
			}
			const r = await api.api.billing.change
				.$post({ json: { plan: target } })
				.catch(() => undefined);
			const body = (await r?.json().catch(() => null)) as {
				error?: string;
				done?: "upgraded" | "scheduled" | "cancelling" | "kept";
			} | null;
			if (!r?.ok)
				return void toast.error(body?.error ?? "Could not change your plan.");
			setConfirm(false);
			// What the server actually did: an upgrade may be scheduled when an immediate charge isn't possible.
			toast.success(
				body?.done === "kept"
					? "Your plan will keep renewing."
					: body?.done === "upgraded"
						? "Upgraded. Your new credits arrive in a moment."
						: body?.done === "cancelling"
							? `Cancelled. You keep your plan until ${date(sub.periodEnd)}.`
							: `Switching to ${usage.plans[target].name} on ${date(sub.periodEnd)}.`,
			);
			refresh();
		} finally {
			going.current = false;
			setBusy(false);
		}
	}

	const label = keep
		? "Keep my plan"
		: !sub
			? "Upgrade"
			: target === "basic"
				? "Cancel plan"
				: higher
					? "Upgrade"
					: "Switch";
	return (
		<>
			<Button
				size="sm"
				variant={keep ? "outline" : "secondary"}
				disabled={busy || (billing.blocked && target !== "basic" && !keep)}
				onClick={() => (sub ? setConfirm(true) : void act())}
				className="w-full cursor-pointer"
			>
				{busy && !sub ? "Opening checkout…" : label}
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

// Under the current plan: when it renews, ends or switches.
export function PlanNote() {
	const sub = useBilling()?.subscription;
	if (!sub) return null;
	return (
		<p className="mb-2 text-xs text-muted-foreground">
			{sub.cancelAtPeriodEnd
				? `Ends on ${date(sub.periodEnd)}, then Basic.`
				: sub.scheduledPlan
					? `Switches to ${sub.scheduledPlan[0].toUpperCase()}${sub.scheduledPlan.slice(1)} on ${date(sub.periodEnd)}.`
					: `Renews on ${date(sub.periodEnd)}.`}
		</p>
	);
}

// Back from the checkout (?billing=paid): say so, open Plan & usage, and re-read until the webhook lands.
export function PaidReturn() {
	useEffect(() => {
		const url = new URL(window.location.href);
		if (url.searchParams.get("billing") !== "paid") return;
		url.searchParams.delete("billing");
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

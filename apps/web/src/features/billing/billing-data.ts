"use client";

import type { PaidPlan } from "@repo/shared/credits";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { refreshUsage, type Usage } from "@/features/credits/usage";
import { api } from "@/lib/api";

export type Plan = Usage["plan"];

type Billing = {
	ready: boolean;
	plans: Plan[]; // on sale
	blocked: boolean;
	subscription: {
		plan: Plan;
		periodEnd: string | null;
		cancelAtPeriodEnd: boolean;
		scheduledPlan: Plan | null;
	} | null;
};

const EVENT = "hexlop:billing";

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

export const refresh = () => {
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

export const date = (iso?: string | null) =>
	iso
		? new Date(iso).toLocaleDateString(undefined, {
				month: "short",
				day: "numeric",
			})
		: "the end of this period";

// Goes to the checkout URL a billing request returned (true), or shows its error (false).
export async function toCheckout(r: Response | undefined) {
	const body = (await r?.json().catch(() => null)) as {
		url?: string;
		error?: string;
	} | null;
	if (!r?.ok || !body?.url) {
		toast.error(body?.error ?? "Could not open the checkout.");
		return false;
	}
	window.location.assign(body.url); // same tab
	return true;
}

export const goToCheckout = async (item: PaidPlan | "pack") =>
	toCheckout(
		await api.api.billing.checkout
			.$post({ json: { item } })
			.catch(() => undefined),
	);

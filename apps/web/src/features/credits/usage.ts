"use client";
// Credits module (web): one cached read of /api/me/usage, shared by the badge,
// the glance popover and Settings. Refetched only when shown and over a minute old.
import type { Plan } from "@repo/shared/credits";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export type Usage = {
	plan: Plan;
	monthly: number;
	extra: number;
	left: number;
	grant: number;
	periodEnd: string;
	// This period; `today` = the last 24 hours of it.
	spent: { reason: Kind; used: number; today: number }[];
	// Credits bought in packs, and when the last purchase landed (the history refetches on change).
	bought: number;
	lastPurchase: string | null;
	plans: Record<
		Usage["plan"],
		{ name: string; price: number; credits: number }
	>;
	pack: { credits: number; price: number };
};
export type Kind = "chat" | "computer" | "media";

const EVENT = "hexlop:usage";
const FRESH_MS = 60_000;
// Last read, per tab: a refresh shows it at once while the fresh read runs.
// Tab-scoped (not localStorage) so another account in this browser never sees it after the tab closes.
const SAVED = "hexlop.usage.v2"; // v2: bought + lastPurchase replace the purchase list
const saved = (): Usage | null => {
	try {
		return JSON.parse(sessionStorage.getItem(SAVED) ?? "null");
	} catch {
		return null;
	}
};
let cache: { at: number; data: Promise<Usage | null> } | undefined;

function load(force = false) {
	if (!force && cache && Date.now() - cache.at < FRESH_MS) return cache.data;
	const data = api.api.me.usage
		.$get()
		.then(async (r) => (r.ok ? ((await r.json()) as Usage) : null))
		.catch(() => null);
	cache = { at: Date.now(), data };
	void data.then((u) => {
		if (u) sessionStorage.setItem(SAVED, JSON.stringify(u));
	});
	void data.then(() => window.dispatchEvent(new Event(EVENT)));
	return data;
}

// After a turn ends: it may have spent credits, so the badge refetches at once.
// shortcut: waits 1.5 s for the settle hook to write; push the balance on the stream if this lags.
export const refreshUsage = () => setTimeout(() => void load(true), 1500);

// `refresh` refetches when stale; call it where the numbers become visible.
export function useUsage() {
	const [usage, setUsage] = useState<Usage | null>(null);
	useEffect(() => {
		const read = () => void cache?.data.then(setUsage);
		window.addEventListener(EVENT, read);
		if (!cache) setUsage(saved());
		void load().then((u) => setUsage((now) => u ?? now));
		return () => window.removeEventListener(EVENT, read);
	}, []);
	return { usage, refresh: () => void load() };
}

export const spentOn = (u: Usage, k: Kind) =>
	u.spent.find((s) => s.reason === k)?.used ?? 0;
export const spentToday = (u: Usage, k: Kind) =>
	u.spent.find((s) => s.reason === k)?.today ?? 0;

// Opens Settings at a section from anywhere (nav-user owns the dialog).
export const OPEN_SETTINGS = "hexlop:open-settings";
// On phones the user card (which owns the dialog) lives in the closed sidebar: open it
// (its Ctrl+B shortcut) and the card opens Settings when it mounts.
export let pendingSettings: string | undefined;
export function openSettings(section: string) {
	const e = new CustomEvent(OPEN_SETTINGS, {
		detail: section,
		cancelable: true,
	});
	if (!window.dispatchEvent(e)) return;
	pendingSettings = section;
	window.dispatchEvent(
		new KeyboardEvent("keydown", { key: "b", ctrlKey: true }),
	);
}
export const takePendingSettings = () => {
	const s = pendingSettings;
	pendingSettings = undefined;
	return s;
};

// This period's credits used, and each kind's share of it (for the block meters).
export const usedOf = (u: Usage) => Math.max(0, u.grant - u.monthly);
export const spentTotal = (u: Usage) => u.spent.reduce((n, s) => n + s.used, 0);

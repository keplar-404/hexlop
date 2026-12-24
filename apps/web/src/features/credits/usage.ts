"use client";
// Credits module (web): one store of /api/me/usage. The badge, the ring, its popover and Settings all
// read it, so one new answer updates every place at once.
import type { Plan } from "@repo/shared/credits";
import { useEffect } from "react";
import { create } from "zustand";
import { COMPUTER_CHANGED } from "@/features/computer/monitor-data";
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
const useStore = create<{ usage: Usage | null }>(() => ({ usage: null }));
export const useUsage = () => useStore((s) => s.usage);

let sent = 0;
let shown = 0; // an answer older than the one shown is dropped
async function load() {
	const id = ++sent;
	const r = await api.api.me.usage.$get().catch(() => undefined);
	const usage = r?.ok ? ((await r.json().catch(() => null)) as Usage) : null;
	if (!usage || id < shown) return;
	shown = id;
	useStore.setState({ usage });
	sessionStorage.setItem(SAVED, JSON.stringify(usage));
}

// After something that may have spent credits.
// shortcut: waits 1.5 s for the settle to be written, and looks again for a slow one.
export const refreshUsage = () => {
	setTimeout(load, 1_500);
	setTimeout(load, 6_000);
};

// The app shell calls this once: shows the last numbers at once, then reads fresh ones, also when
// the user comes back to the tab or the computer goes on or off (its run is billed then).
export function useUsageSync() {
	useEffect(() => {
		const back = () => void (document.hidden || load());
		if (!useStore.getState().usage) useStore.setState({ usage: saved() });
		void load();
		document.addEventListener("visibilitychange", back);
		window.addEventListener(COMPUTER_CHANGED, refreshUsage);
		return () => {
			document.removeEventListener("visibilitychange", back);
			window.removeEventListener(COMPUTER_CHANGED, refreshUsage);
		};
	}, []);
}

// Keeps the numbers live while `on`: on screen now, or work that spends is running.
// Never on an idle page: polling would keep the database awake for nothing.
export function useLiveUsage(on: boolean, everyMs = 5_000) {
	useEffect(() => {
		if (!on) return;
		void load();
		const t = setInterval(() => void (document.hidden || load()), everyMs);
		return () => clearInterval(t);
	}, [on, everyMs]);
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

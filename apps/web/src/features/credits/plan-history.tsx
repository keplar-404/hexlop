"use client";

import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import type { Usage } from "./usage";

type Purchase = {
	reason: string;
	delta: number;
	note: string | null;
	at: string;
};
// Saved in the browser with the purchase time it is current for; logging out drops it.
export const PURCHASES = "hexlop.purchases";
type Saved = { last: string | null; rows: Purchase[] };

// The saved list while `last` (the newest purchase the backend knows) matches it, else one fresh read.
function usePurchases(last: string | null) {
	const [rows, setRows] = useState<Purchase[]>();
	useEffect(() => {
		let saved: Saved | null = null;
		try {
			saved = JSON.parse(localStorage.getItem(PURCHASES) ?? "null");
		} catch {}
		if (saved && saved.last === last) return setRows(saved.rows);
		if (!last) return setRows([]);
		void api.api.me.usage.purchases
			.$get()
			.then(async (r) => (r.ok ? (await r.json()).purchases : undefined))
			.then((rows: Purchase[] | undefined) => {
				if (!rows) return;
				setRows(rows);
				localStorage.setItem(PURCHASES, JSON.stringify({ last, rows }));
			})
			.catch(() => {});
	}, [last]);
	return rows;
}

const when = (iso: string) =>
	new Date(iso).toLocaleString(undefined, {
		month: "short",
		day: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});

// Plan & usage: plan upgrades and credit packs bought.
export function Purchases({ usage }: { usage: Usage }) {
	const rows = usePurchases(usage.lastPurchase);
	if (!rows) return <Skeleton className="h-28 rounded-xl" />;
	return (
		<>
			{rows.length === 0 ? (
				<p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
					No purchases yet. Plan upgrades and credit packs will show here.
				</p>
			) : (
				<div className="max-h-72 overflow-y-auto rounded-xl border bg-card">
					<table className="w-full text-sm">
						<thead className="sticky top-0 bg-card text-xs text-muted-foreground">
							<tr>
								<th className="px-4 py-2 text-left font-medium">Date</th>
								<th className="px-4 py-2 text-left font-medium">Item</th>
								<th className="px-4 py-2 text-right font-medium">Credits</th>
							</tr>
						</thead>
						<tbody className="divide-y">
							{rows.map((r, i) => (
								// biome-ignore lint/suspicious/noArrayIndexKey: read-only list
								<tr key={i}>
									<td className="px-4 py-2.5 whitespace-nowrap text-muted-foreground">
										{when(r.at)}
									</td>
									<td className="px-4 py-2.5">{r.note ?? "Credits"}</td>
									<td className="px-4 py-2.5 text-right tabular-nums">
										{r.delta > 0 && "+"}
										{r.delta.toLocaleString()}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}
		</>
	);
}

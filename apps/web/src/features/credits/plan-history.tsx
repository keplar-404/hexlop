"use client";

import type { Usage } from "./usage";

const when = (iso: string) =>
	new Date(iso).toLocaleString(undefined, {
		month: "short",
		day: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});

// Plan & usage: plan upgrades and credit packs bought.
export function Purchases({ usage }: { usage: Usage }) {
	return (
		<>
			{usage.purchases.length === 0 ? (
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
							{usage.purchases.map((r, i) => (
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

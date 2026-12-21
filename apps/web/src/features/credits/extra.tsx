import { Dots } from "./dots";
import type { Usage } from "./usage";

// Bought credits, kept apart from the plan's: shown only once the user has bought some.
export function Extra({ usage, compact }: { usage: Usage; compact?: boolean }) {
	// Packs only: a plan's credits are in `monthly`, not `extra`. Refunds and chargebacks of packs
	// (billing module, "(credit pack)" in the note) change what was bought, not what was used.
	const bought = usage.purchases
		.filter(
			(p) =>
				p.reason === "pack" ||
				(p.reason === "refund" && !!p.note?.includes("(credit pack)")),
		)
		.reduce((n, p) => n + p.delta, 0);
	if (bought <= 0) return null;
	const left = Math.max(0, usage.extra);
	const used = Math.max(0, bought - left);
	const usd = (c: number) =>
		`$${((c * usage.pack.price) / usage.pack.credits).toFixed(2)}`;
	return (
		<div
			className={
				compact
					? "flex flex-col gap-1.5 border-t pt-3 text-xs"
					: "mt-3 flex flex-col gap-2 rounded-xl border bg-card p-4 text-sm"
			}
		>
			<div className="flex items-baseline justify-between gap-2">
				<span className="font-mono text-muted-foreground uppercase">
					Extra credits
				</span>
				<span>
					<b className="font-semibold tabular-nums">{left.toLocaleString()}</b>
					<span className="text-muted-foreground">
						{" "}
						of {bought.toLocaleString()} left
					</span>
				</span>
			</div>
			<Dots value={used} max={bought} count={compact ? 44 : 96} />
			<div className="flex justify-between text-xs text-muted-foreground">
				<span>
					Used {used.toLocaleString()} · {usd(used)}
				</span>
				<span>
					{usd(left)} left{compact ? "" : ` of ${usd(bought)} · never expires`}
				</span>
			</div>
		</div>
	);
}

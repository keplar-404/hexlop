import { SIZES, type Size } from "@repo/shared/computer-sizes";

// What the picked size costs, and how long the balance lasts on it.
export function Cost({
	size,
	now,
	left,
}: {
	size: Size;
	now: Size;
	left: number;
}) {
	const { perMin } = SIZES[size];
	const more = perMin - SIZES[now].perMin;
	const hours = Math.max(0, left) / perMin / 60;
	const cells = [
		["Per hour", `${(perMin * 60).toLocaleString()} credits`],
		[
			"Price change",
			more === 0
				? "Same as now"
				: `${Math.abs(more)} credits a minute ${more > 0 ? "more" : "less"}`,
		],
		[
			"Your credits last",
			hours < 1 ? `${Math.floor(hours * 60)} min` : `${hours.toFixed(1)} hours`,
		],
	];
	return (
		<>
			<dl className="mt-4 grid grid-cols-3 gap-3">
				{cells.map(([k, v]) => (
					<div key={k}>
						<dt className="font-mono text-[11px] text-muted-foreground uppercase">
							{k}
						</dt>
						<dd className="mt-0.5 text-sm font-medium tabular-nums">{v}</dd>
					</div>
				))}
			</dl>
			<p className="mt-2 text-xs text-muted-foreground">
				Charged by the second, only while the computer is on. Chat and media use
				the same credits, so they shorten that time.
			</p>
		</>
	);
}

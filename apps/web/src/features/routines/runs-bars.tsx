"use client";

import { format, parseISO } from "date-fns";
import {
	Bar,
	BarChart,
	CartesianGrid,
	LabelList,
	Rectangle,
	XAxis,
	YAxis,
} from "recharts";
import {
	type ChartConfig,
	ChartContainer,
	ChartTooltip,
	ChartTooltipContent,
} from "@/components/ui/chart";

type BarShapeProps = React.ComponentProps<typeof Rectangle> & {
	payload?: { ok: number; failed: number };
};

const CHART = {
	ok: { label: "Succeeded", color: "var(--chart-2)" },
	failed: { label: "Failed", color: "var(--destructive)" },
} satisfies ChartConfig;

export type RunBar = {
	at: string;
	ok: number;
	failed: number;
	total: number;
	label: string;
};

// Succeeded and failed runs per period, stacked, with each period's total on top.
export function RunsBars({ bars, days }: { bars: RunBar[]; days: boolean }) {
	const n = bars.length;
	// Up to 14 bars every bar is labelled; a long custom range labels every k-th from the first.
	const k = n <= 14 ? 1 : Math.ceil(n / 7);
	const longDays = days && n > 14;
	// Room above the tallest bar for its number; at least 4, so one run isn't a full-height bar.
	const top = Math.max(4, ...bars.map((b) => b.total));
	return (
		<ChartContainer
			config={CHART}
			// A soft gray panel behind the bars.
			className="aspect-auto h-36 w-full rounded-md bg-muted/40 px-1 pt-1"
		>
			<BarChart data={bars} margin={{ top: 16, right: 0, left: 0 }}>
				<YAxis hide domain={[0, top]} />
				{/* Faint guide lines behind the bars. */}
				<CartesianGrid vertical={false} stroke="var(--border)" />
				<XAxis
					dataKey="label"
					tickLine={false}
					axisLine={false}
					interval={0}
					tickFormatter={(v: string, i: number) =>
						i % k === 0
							? longDays
								? format(parseISO(bars[i].at), "M/d")
								: v
							: ""
					}
					fontSize={11}
				/>
				<ChartTooltip
					cursor={{ fill: "var(--muted)", opacity: 0.5, radius: 4 }}
					content={<ChartTooltipContent />}
				/>
				{/* One bar per day: outer corners round, the seam between the two parts square. */}
				<Bar
					dataKey="ok"
					stackId="a"
					fill="var(--color-ok)"
					maxBarSize={28}
					shape={(p: BarShapeProps) => (
						<Rectangle {...p} radius={p.payload?.failed ? [0, 0, 3, 3] : 3} />
					)}
				>
					{/* No failures: the red part has no height, so the total goes on the orange one. */}
					<LabelList
						dataKey={(d: { total: number; failed: number }) =>
							d.failed ? null : d.total
						}
						position="top"
						className="fill-muted-foreground"
						fontSize={10}
						formatter={(v) => (v ? v : "")}
					/>
				</Bar>
				<Bar
					dataKey="failed"
					stackId="a"
					fill="var(--color-failed)"
					maxBarSize={28}
					shape={(p: BarShapeProps) => (
						<Rectangle {...p} radius={p.payload?.ok ? [3, 3, 0, 0] : 3} />
					)}
				>
					{/* The day's total over its bar, so 14 runs with 10 failed reads at a glance. */}
					<LabelList
						dataKey={(d: { total: number; failed: number }) =>
							d.failed ? d.total : null
						}
						position="top"
						className="fill-muted-foreground"
						fontSize={10}
						formatter={(v) => (v ? v : "")}
					/>
				</Bar>
			</BarChart>
		</ChartContainer>
	);
}

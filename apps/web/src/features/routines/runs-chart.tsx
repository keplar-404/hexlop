"use client";

import {
	differenceInDays,
	format,
	parseISO,
	subDays,
	subMonths,
	subWeeks,
	subYears,
} from "date-fns";
import { CalendarIcon } from "lucide-react";
import { useState } from "react";
import type { DateRange } from "react-day-picker";
import {
	Bar,
	BarChart,
	CartesianGrid,
	LabelList,
	Rectangle,
	XAxis,
	YAxis,
} from "recharts";

type BarShapeProps = React.ComponentProps<typeof Rectangle> & {
	payload?: { ok: number; failed: number };
};

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
	type ChartConfig,
	ChartContainer,
	ChartTooltip,
	ChartTooltipContent,
} from "@/components/ui/chart";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { type ChartQuery, useRoutineChart } from "./data";

const CHART = {
	ok: { label: "Succeeded", color: "var(--chart-2)" },
	failed: { label: "Failed", color: "var(--destructive)" },
} satisfies ChartConfig;
const PERIODS = {
	day: { label: "Daily", back: (d: Date) => subDays(d, 13), fmt: "d" },
	week: { label: "Weekly", back: (d: Date) => subWeeks(d, 11), fmt: "M/d" },
	month: {
		label: "Monthly",
		back: (d: Date) => subMonths(d, 11),
		fmt: "MMM",
	},
	year: { label: "Yearly", back: (d: Date) => subYears(d, 4), fmt: "yyyy" },
} as const;
type Unit = ChartQuery["unit"];
const ymd = (d: Date) => format(d, "yyyy-MM-dd");

export function RunsChart({ id }: { id: string }) {
	const [period, setPeriod] = useState<Unit | "range">("day");
	const [range, setRange] = useState<DateRange>();
	const now = new Date();
	// A custom range shows days, or months past a year (the API caps daily bars).
	const q: ChartQuery =
		period === "range" && range?.from
			? {
					unit:
						differenceInDays(range.to ?? range.from, range.from) > 366
							? "month"
							: "day",
					from: ymd(range.from),
					to: ymd(range.to ?? range.from),
				}
			: {
					unit: period === "range" ? "day" : period,
					from: ymd(PERIODS[period === "range" ? "day" : period].back(now)),
					to: ymd(now),
				};
	const { data } = useRoutineChart(id, q);
	const bars = (data?.bars ?? []).map((b) => ({
		...b,
		total: b.ok + b.failed,
		label: format(parseISO(b.at), PERIODS[q.unit].fmt),
	}));
	const n = bars.length;
	// Up to 14 bars every bar is labelled; a long custom range labels every k-th from the first.
	const k = n <= 14 ? 1 : Math.ceil(n / 7);
	const longDays = q.unit === "day" && n > 14;
	const sum = bars.reduce(
		(t, b) => ({ ok: t.ok + b.ok, failed: t.failed + b.failed }),
		{ ok: 0, failed: 0 },
	);
	const runs = sum.ok + sum.failed;
	// Room above the tallest bar for its number; at least 4, so one run isn't a full-height bar.
	const top = Math.max(4, ...bars.map((b) => b.total));
	const span = q.unit === "month" || q.unit === "year" ? "MMM yyyy" : "MMM d";

	return (
		<Card size="sm">
			<CardHeader className="flex flex-wrap items-center gap-2">
				<Tabs
					value={period === "range" ? "" : period}
					onValueChange={(v) => v && setPeriod(v as Unit)}
				>
					<TabsList>
						{(Object.keys(PERIODS) as Unit[]).map((u) => (
							<TabsTrigger key={u} value={u} className="capitalize">
								{u}
							</TabsTrigger>
						))}
					</TabsList>
				</Tabs>
				<Popover>
					<PopoverTrigger
						render={
							<Button
								variant={period === "range" ? "secondary" : "outline"}
								size="sm"
								className="ml-auto"
							/>
						}
					>
						<CalendarIcon data-icon="inline-start" />
						{format(parseISO(q.from), span)} – {format(parseISO(q.to), span)}
					</PopoverTrigger>
					<PopoverContent className="w-auto p-0" align="end">
						<Calendar
							mode="range"
							selected={range}
							onSelect={(r) => {
								setRange(r);
								setPeriod("range");
							}}
							disabled={{ after: now }}
							numberOfMonths={1}
						/>
					</PopoverContent>
				</Popover>
			</CardHeader>
			<CardContent>
				{/* The period in numbers, and what the colors mean. */}
				<div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
					<span className="font-medium text-foreground tabular-nums">
						{runs} run{runs === 1 ? "" : "s"}
					</span>
					<span className="flex items-center gap-1.5 text-muted-foreground tabular-nums">
						<span className="size-2 rounded-[2px] bg-chart-2" />
						{sum.ok} succeeded
					</span>
					<span className="flex items-center gap-1.5 text-muted-foreground tabular-nums">
						<span className="size-2 rounded-[2px] bg-destructive" />
						{sum.failed} failed
					</span>
					{runs > 0 && (
						<span className="ml-auto text-muted-foreground tabular-nums">
							{Math.round((100 * sum.ok) / runs)}% success
						</span>
					)}
				</div>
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
								<Rectangle
									{...p}
									radius={p.payload?.failed ? [0, 0, 3, 3] : 3}
								/>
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
			</CardContent>
		</Card>
	);
}

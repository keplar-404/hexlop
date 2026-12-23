"use client";

import { cn } from "cn";
import { useState } from "react";
import { agoText, COLS, type Column, columnsOf } from "./load-columns";
import type { Use } from "./monitor-data";

const ROWS = 16;
const CELL = 10; // px, with its 2 px gap
const rowsOf = (percent: number) =>
	Math.round((Math.min(100, Math.max(0, percent)) / 100) * ROWS);
const CELLS = `repeating-linear-gradient(to top, #000 0 ${CELL - 2}px, transparent ${CELL - 2}px ${CELL}px)`;

// An LED wall of the last 10 minutes: orange columns are CPU, the white cell in each is memory. The
// time runs from 10 minutes ago to now; point at a column to read it.
export function LoadChart({ history }: { history: Use["history"] }) {
	const [over, setOver] = useState<number>();
	const cols = columnsOf(history);
	const last = cols.at(-1);
	const read = (over !== undefined && cols[over]) || last;
	const peak = Math.max(0, ...cols.map((c) => c?.cpu ?? 0));
	return (
		<div className="font-mono text-[11px] text-muted-foreground">
			<div className="flex flex-wrap items-center gap-x-5 gap-y-1 tabular-nums">
				<Key className="bg-primary" name="CPU" value={read?.cpu} />
				<Key className="bg-foreground" name="Memory" value={read?.mem} />
				<span>
					Peak CPU <Percent value={peak} />
				</span>
			</div>
			{/* Its own line, always there: a longer time must not push the chart down. */}
			<p className="mt-1 mb-3 h-4 truncate text-foreground tabular-nums">
				{read &&
					`${agoText(read.ago)} · ${new Date(read.at).toLocaleTimeString()}`}
			</p>
			<div className="flex gap-2">
				<div className="flex w-8 flex-col justify-between text-right">
					<span>100%</span>
					<span>50%</span>
					<span>0%</span>
				</div>
				<div
					role="img"
					aria-label={`CPU and memory over the last 10 minutes. Now: CPU ${last?.cpu ?? 0}%, memory ${last?.mem ?? 0}%. Peak CPU ${peak}%.`}
					className="flex min-w-0 flex-1 touch-pan-y"
					style={{
						height: ROWS * CELL - 2,
						maskImage: CELLS,
						maskPosition: "bottom",
					}}
					onPointerLeave={() => setOver(undefined)}
					onPointerMove={(e) => {
						const r = e.currentTarget.getBoundingClientRect();
						const i = Math.floor(((e.clientX - r.left) / r.width) * COLS);
						setOver(Math.min(COLS - 1, Math.max(0, i)));
					}}
				>
					{cols.map((c, i) => (
						<Led
							// biome-ignore lint/suspicious/noArrayIndexKey: fixed columns
							key={i}
							col={c}
							newest={i === COLS - 1}
							over={i === over}
						/>
					))}
				</div>
			</div>
			<div className="mt-2 flex justify-between pl-10">
				{[10, 8, 6, 4, 2, 0].map((m) => (
					<span key={m} className={cn(m % 10 && m !== 4 && "@max-lg:hidden")}>
						{m ? `${m} min ago` : "Now"}
					</span>
				))}
			</div>
		</div>
	);
}

function Led({
	col,
	newest,
	over,
}: {
	col?: Column;
	newest: boolean;
	over: boolean;
}) {
	return (
		<div className="relative h-full flex-1 px-px">
			<div
				className={cn(
					"relative size-full",
					over ? "bg-muted-foreground/35" : "bg-muted-foreground/12",
				)}
			>
				{col && (
					<>
						<div
							className={cn(
								"absolute inset-x-0 bottom-0 transition-[height] duration-500 motion-reduce:transition-none",
								newest && "animate-pulse motion-reduce:animate-none",
							)}
							style={{
								height: rowsOf(col.cpu) * CELL,
								background:
									"linear-gradient(to top, color-mix(in oklab, var(--primary) 35%, transparent), var(--primary) 70%, #fdba74) bottom / 100% 158px",
							}}
						/>
						<div
							className="absolute inset-x-0 bg-foreground/90"
							style={{
								height: CELL - 2,
								bottom: (Math.max(1, rowsOf(col.mem)) - 1) * CELL,
							}}
						/>
					</>
				)}
			</div>
		</div>
	);
}

function Key({
	className,
	name,
	value,
}: {
	className: string;
	name: string;
	value?: number;
}) {
	return (
		<span className="flex items-center gap-1.5">
			<span className={cn("size-2 rounded-[2px]", className)} />
			{name}
			<Percent value={value} className="font-semibold text-foreground" />
		</span>
	);
}

// As wide as "100%", so the row never re-wraps when a number grows.
function Percent({ value, className }: { value?: number; className?: string }) {
	return (
		<span className={cn("inline-block min-w-[4ch]", className)}>
			{value ?? "–"}%
		</span>
	);
}

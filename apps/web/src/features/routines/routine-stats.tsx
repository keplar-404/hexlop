"use client";

import {
	Card,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import type { RoutinePage as Page } from "./data";
import { day, statusOf, time } from "./routine-format";

// Three small cards: total runs, success rate, last run.
export function RoutineStats({ stats, runs }: Pick<Page, "stats" | "runs">) {
	return (
		<div className="grid grid-cols-3 gap-2">
			{(
				[
					["Runs", stats.runs, "Total runs"],
					[
						"Success",
						stats.ok + stats.failed
							? `${Math.round((100 * stats.ok) / (stats.ok + stats.failed))}%`
							: "–",
						`${stats.failed} failure${stats.failed === 1 ? "" : "s"}`,
					],
					[
						"Last run",
						runs[0] ? day(runs[0].startedAt) : "–",
						runs[0]
							? `${time(runs[0].startedAt)} · ${statusOf(runs[0].status).label}`
							: "No runs yet",
					],
				] as const
			).map(([label, value, note]) => (
				<Card key={label} size="sm" className="min-w-0">
					<CardHeader className="gap-1">
						<CardDescription className="font-mono text-[11px] uppercase">
							{label}
						</CardDescription>
						<CardTitle className="truncate text-lg tabular-nums">
							{value}
						</CardTitle>
						<CardDescription className="truncate text-xs">
							{note}
						</CardDescription>
					</CardHeader>
				</Card>
			))}
		</div>
	);
}

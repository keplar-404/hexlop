"use client";
import { when } from "@/components/chat-row-parts";
import { Badge } from "@/components/ui/badge";
import { pickRoutine } from "@/lib/chat-ui";
import { cn } from "@/lib/utils";
import type { AgentRun, RoutineItem } from "./data";
import { RoutineTile } from "./routine-tile";
import { Spark, STATUS } from "./run-card";
import { describeTiming, type Repeat } from "./timing";

// One routine in the agent's Routines tab: name, state, timing, last run, waiting approvals, 14-day spark.
export function RoutineRow({ r, runs }: { r: RoutineItem; runs: AgentRun[] }) {
	const last = runs[0];
	return (
		<button
			type="button"
			onClick={() => pickRoutine(r.id)}
			className="flex w-full min-w-0 items-start gap-3 rounded-xl border bg-card p-3 text-left transition-colors hover:border-foreground/15 hover:bg-muted/40"
		>
			<RoutineTile r={r} />
			<span className="flex min-w-0 flex-1 flex-col gap-1">
				<span className="flex items-center gap-2">
					<span className="truncate font-medium">{r.name}</span>
					<Badge variant="outline" className="ml-auto shrink-0 gap-1.5">
						<span
							className={cn(
								"size-1.5 rounded-full",
								r.enabled ? "bg-emerald-500" : "bg-amber-500",
							)}
						/>
						{r.enabled ? "Active" : "Paused"}
					</Badge>
				</span>
				<span className="truncate text-xs text-muted-foreground">
					{describeTiming({
						startAt: r.startAt,
						repeat: r.repeat as Repeat,
						app: r.app,
					})}
				</span>
				<span className="flex min-w-0 items-center gap-2">
					<Badge
						variant="secondary"
						className="min-w-0 max-w-full truncate font-normal"
					>
						{last
							? `Last run ${when(last.startedAt)} · ${STATUS[last.status]}`
							: r.lastRun
								? `Last run ${when(r.lastRun)}`
								: "No runs yet"}
					</Badge>
					{r.needs > 0 && <Badge>{r.needs} waiting approval</Badge>}
					<Spark runs={runs} />
				</span>
			</span>
		</button>
	);
}

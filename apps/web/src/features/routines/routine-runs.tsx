"use client";

import { runPath } from "@repo/shared/paths";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Glide } from "@/components/ui/glide";
import { cn } from "@/lib/utils";
import type { RoutinePage as Page } from "./data";
import { statusOf, when } from "./routine-format";

// The routine's runs, newest first, on a timeline. In the panel a run opens in the Run tab.
export function RoutineRuns({
	id,
	runs,
	inPanel,
	showRun,
}: {
	id: string;
	runs: Page["runs"];
	inPanel: boolean;
	showRun: (chatId: string) => void;
}) {
	return (
		<section className="flex flex-col gap-2">
			<h2 className="font-mono text-[11px] text-muted-foreground uppercase">
				Runs
			</h2>
			{runs.length === 0 && (
				<p className="text-sm text-muted-foreground">
					No runs yet. Press Run test to try it now.
				</p>
			)}
			<ol className="flex flex-col">
				<Glide items="[data-glide-item]" />
				{runs.map((run, i) => {
					const row = (
						<>
							<span className="flex flex-col items-center self-stretch pt-1.5">
								<span
									className={cn(
										"size-2 shrink-0 rounded-full",
										run.status === "failed"
											? "bg-destructive"
											: run.status === "ok"
												? "bg-muted-foreground"
												: "bg-primary",
									)}
								/>
								{i < runs.length - 1 && (
									<span className="w-px flex-1 bg-border" />
								)}
							</span>
							<span className="flex min-w-0 flex-1 flex-col gap-1">
								<span className="flex flex-wrap items-center gap-2">
									<span className="text-sm font-medium">
										{when(run.startedAt)}
									</span>
									<Badge variant={statusOf(run.status).variant}>
										{statusOf(run.status).label}
									</Badge>
									{run.trigger !== "schedule" && (
										<Badge variant="secondary">
											{run.trigger === "event" ? "event" : "test"}
										</Badge>
									)}
								</span>
								{(run.error || run.summary) && (
									<span className="line-clamp-2 text-xs text-muted-foreground">
										{run.error || run.summary}
									</span>
								)}
							</span>
						</>
					);
					const cls = "flex w-full gap-3 rounded-md p-2 text-left";
					return (
						<li key={run.id}>
							{inPanel ? (
								<button
									type="button"
									data-glide-item
									className={cls}
									onClick={() => showRun(run.chatId)}
								>
									{row}
								</button>
							) : (
								<Link
									data-glide-item
									className={cls}
									href={runPath(id, run.chatId)}
								>
									{row}
								</Link>
							)}
						</li>
					);
				})}
			</ol>
		</section>
	);
}

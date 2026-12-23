"use client";

import { Badge } from "@/components/ui/badge";
import { Blocks, Dots } from "./dots";
import { Extra } from "./extra";
import { day, KINDS } from "./glance";
import { spentOn, spentToday, spentTotal, type Usage, usedOf } from "./usage";
import { UsageWindowInfo } from "./window-info";

// Plan & usage: credits left, refill date, and spend per kind (month vs last 24 h).
export function UsageCard({ usage }: { usage: Usage }) {
	return (
		<>
			<div className="rounded-xl border bg-card p-5">
				<div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
					<p>
						<span className="text-2xl font-semibold tabular-nums">
							{Math.max(0, usage.monthly).toLocaleString()} credits left
						</span>{" "}
						<span className="text-sm text-muted-foreground">
							of {usage.grant.toLocaleString()} total
						</span>
					</p>
					<span className="flex items-center gap-2 text-xs text-muted-foreground">
						<Badge variant="outline">{usage.plans[usage.plan].name}</Badge>
						Refills {day(usage.periodEnd)}
					</span>
				</div>
				<Dots value={usedOf(usage)} max={usage.grant} count={96} />
				<div className="mt-5 grid gap-6 @lg:grid-cols-3 @lg:divide-x [&>*]:@lg:pr-6">
					{KINDS.map((k) => (
						<div key={k.id} className="flex flex-col gap-2">
							<div className="flex items-center justify-between text-xs">
								<span className="flex items-center gap-1.5 font-mono text-muted-foreground uppercase">
									<k.icon className="size-3.5" />
									{k.label}
								</span>
								<span className="font-medium tabular-nums">
									{spentOn(usage, k.id).toLocaleString()}
								</span>
							</div>
							<Blocks
								value={spentOn(usage, k.id)}
								today={spentToday(usage, k.id)}
								max={spentTotal(usage)}
							/>
						</div>
					))}
				</div>
			</div>
			<p className="mt-2 flex gap-4 text-xs text-muted-foreground">
				<span className="flex items-center gap-1.5">
					<span className="size-2 rounded-[2px] bg-primary" /> Total usage this
					month
				</span>
				<span className="flex items-center gap-1.5">
					<span className="size-2 rounded-[2px] bg-foreground/85" /> Last 24
					hours
				</span>
				<UsageWindowInfo periodEnd={usage.periodEnd} />
			</p>
			<Extra usage={usage} />
			{usage.left <= 0 && (
				<p className="mt-2 text-sm text-destructive">
					You're out of credits. Your agents are paused: choose a plan or buy a
					credit pack. On a plan, chat on your own keys keeps working.
				</p>
			)}
		</>
	);
}

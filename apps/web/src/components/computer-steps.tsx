"use client";

import type { EveToolPart } from "eve/react";
import { ToolRow } from "@/components/chat/tool-row";

// The computer tab's step list: each step with a dot (green done, red failed) on a dashed line.
export function ComputerSteps({ steps }: { steps: EveToolPart[] }) {
	return (
		<div className="flex min-h-40 min-w-0 flex-1 flex-col gap-2.5 rounded-2xl border bg-card p-4 text-sm shadow-sm">
			<p className="font-semibold text-sm">Computer steps</p>
			<p className="text-muted-foreground text-xs">Activity</p>
			{steps.length === 0 ? (
				<p className="text-xs text-muted-foreground">No computer steps yet.</p>
			) : (
				// Fixed-height card: only the list scrolls, with a thin bar.
				<div className="-mr-2 min-h-0 overflow-x-hidden overflow-y-auto pr-2">
					{/* pb-1: a spinning icon's rotated box pokes past the end and toggled the scrollbar. */}
					<div className="ml-1 flex min-w-0 flex-col gap-2.5 border-border border-l border-dashed pb-1 pl-4 [&>*]:relative [&>*]:before:absolute [&>*]:before:top-2 [&>*]:before:-left-[19.5px] [&>*]:before:size-1.5 [&>*]:before:rounded-full [&>*]:before:bg-muted-foreground [&>[data-result=ok]]:before:bg-emerald-500 [&>[data-result=failed]]:before:bg-destructive">
						{steps.map((p) => (
							<div
								key={p.callId}
								data-result={
									p.state === "completed"
										? "ok"
										: p.state === "failed" || p.state === "rejected"
											? "failed"
											: undefined
								}
							>
								<ToolRow part={p} />
							</div>
						))}
					</div>
				</div>
			)}
		</div>
	);
}

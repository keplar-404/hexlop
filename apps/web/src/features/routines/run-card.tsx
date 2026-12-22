"use client";

import { ClockIcon } from "lucide-react";
import { when } from "@/components/chat-row-parts";
import { openRun, pickRoutine } from "@/lib/chat-ui";
import { cn } from "@/lib/utils";

import type { AgentRun } from "./data";
import { RunSummary, RunTurn } from "./run-summary";

// 14 tiny bars, one per day, from the agent's latest runs already loaded (no request).
// shortcut: those are the agent's last 50 runs, so a very busy routine's older days show low.
export function Spark({ runs }: { runs: AgentRun[] }) {
	const days = Array.from({ length: 14 }, () => ({ n: 0, bad: false }));
	const today = new Date().setHours(0, 0, 0, 0);
	for (const r of runs) {
		const i =
			13 -
			Math.floor((today - new Date(r.startedAt).setHours(0, 0, 0, 0)) / 864e5);
		if (i < 0 || i > 13) continue;
		days[i].n++;
		if (r.status === "failed") days[i].bad = true;
	}
	const max = Math.max(1, ...days.map((d) => d.n));
	return (
		<span className="ml-auto flex h-4 items-end gap-px" aria-hidden>
			{days.map((d, i) => (
				<span
					// biome-ignore lint/suspicious/noArrayIndexKey: fixed 14 days
					key={i}
					className={cn(
						"w-1 rounded-[1px]",
						d.bad ? "bg-destructive" : d.n ? "bg-primary" : "bg-muted",
					)}
					style={{ height: `${d.n ? 30 + (70 * d.n) / max : 15}%` }}
				/>
			))}
		</span>
	);
}

export const STATUS: Record<AgentRun["status"], string> = {
	running: "Running",
	ok: "Done",
	failed: "Failed",
	needs_you: "Needs you",
};

function RunStatus({ run }: { run: AgentRun }) {
	const needs = run.needs > 0 || run.status === "needs_you";
	return (
		<span
			className={cn(
				"rounded-full border px-2 py-0.5 text-[11px]",
				needs
					? "border-primary/40 font-medium text-primary"
					: run.status === "failed"
						? "border-destructive/40 text-destructive"
						: "text-muted-foreground",
			)}
		>
			{needs ? "Needs you" : STATUS[run.status]}
		</span>
	);
}

// A run in the agent's chat, where it happened in time, shaped like a normal turn:
// what it was sent, its steps, its reply.
export function RunCard({ run }: { run: AgentRun }) {
	return (
		<div className="flex flex-col gap-6">
			<span className="-mb-4 flex flex-wrap items-center justify-end gap-2 text-xs text-muted-foreground">
				<ClockIcon className="size-3" aria-hidden />
				<span className="font-medium text-foreground">{run.routine}</span>
				<span>{when(run.startedAt)}</span>
				<span>{TRIGGER[run.trigger] ?? run.trigger}</span>
				<RunStatus run={run} />
			</span>
			{run.status === "running" ? (
				<RunSummary run={run} />
			) : (
				// Remounts when the run ends, so its last events load.
				<RunTurn key={`${run.chatId}:${run.status}`} run={run} />
			)}
			<span className="-mt-3 flex gap-3 pl-12 text-xs">
				<button
					type="button"
					className="text-primary hover:underline"
					onClick={() => openRun(run.chatId)}
				>
					Open run
				</button>
				{run.needs > 0 && (
					<button
						type="button"
						className="font-medium text-primary hover:underline"
						onClick={() => pickRoutine(run.routineId)}
					>
						Review {run.needs} waiting
					</button>
				)}
			</span>
		</div>
	);
}

export const TRIGGER: Record<string, string> = {
	schedule: "Scheduled",
	event: "App event",
	test: "Test run",
	agent: "Started by the agent",
};

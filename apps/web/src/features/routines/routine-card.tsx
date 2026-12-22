"use client";

import { CopyIcon, PauseIcon, PencilIcon, PlayIcon } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardDescription,
	CardFooter,
	CardHeader,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { RoutinePage as Page } from "./data";
import { DeleteRoutine } from "./routine-delete";
import { when } from "./routine-format";
import { RoutineTile } from "./routine-tile";
import { describeTiming, type Repeat } from "./timing";

// The routine's card: name, state, timing, and Run test / Pause / Edit / Delete.
export function RoutineCard({
	r,
	runs,
	inPanel,
	busy,
	editing,
	runTest,
	toggle,
	onEdit,
	onBack,
}: {
	r: Page["routine"];
	runs: number;
	inPanel: boolean;
	busy: boolean;
	editing: boolean;
	runTest: () => void;
	toggle: () => void;
	onEdit: () => void;
	onBack?: () => void;
}) {
	return (
		<Card size="sm">
			<CardHeader className="flex items-start gap-3">
				<RoutineTile r={r} />
				<div className="flex min-w-0 flex-1 flex-col gap-0.5">
					<div className="flex items-center gap-2">
						<h1 className="truncate text-base font-semibold">{r.name}</h1>
						<Badge variant="outline" className="ml-auto shrink-0 gap-1.5">
							<span
								className={cn(
									"size-1.5 rounded-full",
									r.enabled ? "bg-emerald-500" : "bg-amber-500",
								)}
							/>
							{r.enabled ? "Active" : "Paused"}
						</Badge>
					</div>
					<CardDescription className="truncate">
						{describeTiming({
							startAt: r.startAt,
							repeat: r.repeat as Repeat,
							app: r.app,
						})}{" "}
						· {r.timezone}
						{r.enabled && r.nextRunAt ? ` · next ${when(r.nextRunAt)}` : ""}
					</CardDescription>
					<button
						type="button"
						className={cn(
							"w-fit items-center gap-1 font-mono text-xs text-muted-foreground hover:text-foreground",
							inPanel ? "hidden" : "inline-flex",
						)}
						onClick={() =>
							navigator.clipboard
								.writeText(r.id)
								.then(() => toast("Routine ID copied"))
						}
					>
						{r.id} <CopyIcon aria-label="Copy routine ID" />
					</button>
				</div>
			</CardHeader>
			<CardFooter className="flex flex-wrap gap-2">
				<Button size="sm" onClick={runTest} disabled={busy}>
					<PlayIcon data-icon="inline-start" />
					{busy ? "Starting…" : "Run test"}
				</Button>
				<Button variant="outline" size="sm" onClick={toggle}>
					{r.enabled ? (
						<PauseIcon data-icon="inline-start" />
					) : (
						<PlayIcon data-icon="inline-start" />
					)}
					{r.enabled ? "Pause" : "Resume"}
				</Button>
				{inPanel && (
					<Button
						variant="outline"
						size="sm"
						aria-pressed={editing}
						onClick={onEdit}
					>
						<PencilIcon data-icon="inline-start" /> Edit
					</Button>
				)}
				<DeleteRoutine id={r.id} name={r.name} runs={runs} onBack={onBack} />
			</CardFooter>
		</Card>
	);
}

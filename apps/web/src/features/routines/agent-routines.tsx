"use client";
// Routines belong to an agent: its runs show in its chat and in the right panel.
import { PlusIcon } from "lucide-react";
import { useState } from "react";
import { SavedChat } from "@/components/chat/saved-chat";
import { when } from "@/components/chat-row-parts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Glide } from "@/components/ui/glide";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
	pickRoutine,
	useChatId,
	usePickedRoutine,
	useRunChat,
} from "@/lib/chat-ui";
import { cn } from "@/lib/utils";
import { CreateRoutineDialog } from "./create-dialog";
import { useAgentRuns, useRoutines } from "./data";
import { RoutinePage } from "./routine-page";
import { RoutineTile } from "./routine-tile";
import { Spark, STATUS } from "./run-card";
import { describeTiming, type Repeat } from "./timing";

type Filter = "all" | "active" | "paused";

// Right panel, Routines tab: this agent's routines and their runs.
export function AgentRoutines() {
	const agentId = useChatId();
	const { data } = useRoutines();
	const runs = useAgentRuns(agentId).data?.runs;
	const [open, setOpen] = useState(false);
	const [filter, setFilter] = useState<Filter>("all");
	// A routine picked here opens in this tab: the user stays in the agent's chat.
	const picked = usePickedRoutine();
	// Set by Back: the list then slides in from the left.
	const [back, setBack] = useState(false);
	if (!agentId)
		return (
			<p className="p-6 text-center text-sm text-muted-foreground">
				Open an agent's chat to see its routines.
			</p>
		);
	const mine = data?.routines.filter((r) => r.agentId === agentId) ?? [];
	if (picked && mine.some((r) => r.id === picked))
		return (
			// Own key per routine: a fresh element, so the slide replays each time.
			<div
				key={picked}
				className="flex w-full min-w-0 flex-col slide-in-from-right animate-in duration-300 ease-out"
			>
				<RoutinePage
					id={picked}
					onBack={() => {
						setBack(true);
						pickRoutine(undefined);
					}}
				/>
			</div>
		);
	return (
		<div
			className={cn(
				"flex min-h-full w-full min-w-0 flex-col gap-3 overflow-hidden p-3",
				back && "slide-in-from-left animate-in duration-300 ease-out",
			)}
		>
			<div className="flex items-center gap-2">
				<span className="font-medium">Routines</span>
				<Button
					size="sm"
					variant="outline"
					className="ml-auto"
					onClick={() => setOpen(true)}
				>
					<PlusIcon />
					New routine
				</Button>
			</div>
			{data && !mine.length && (
				<p className="m-auto max-w-64 pb-16 text-center text-base text-muted-foreground/60">
					No routines yet. Ask this agent, e.g. "every morning at 9, check …",
					or add one here.
				</p>
			)}
			{mine.length > 0 && (
				<Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
					<TabsList className="w-full">
						<Glide items="[role=tab]" />
						{(["all", "active", "paused"] as const).map((f) => (
							<TabsTrigger key={f} value={f} className="capitalize">
								{f}
							</TabsTrigger>
						))}
					</TabsList>
				</Tabs>
			)}
			{mine.length > 0 &&
				!mine.some((r) =>
					filter === "all" ? true : (filter === "active") === r.enabled,
				) && (
					<p className="py-10 text-center text-xs text-muted-foreground/70">
						No {filter} routines
					</p>
				)}
			{mine
				.filter((r) =>
					filter === "all" ? true : (filter === "active") === r.enabled,
				)
				.map((r) => {
					const own = runs?.filter((x) => x.routineId === r.id) ?? [];
					const last = own[0];
					return (
						<button
							key={r.id}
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
									<Spark runs={own} />
								</span>
							</span>
						</button>
					);
				})}
			<CreateRoutineDialog
				open={open}
				onOpenChange={setOpen}
				agentId={agentId}
			/>
		</div>
	);
}

// Right panel, Run tab: one run's messages, steps and reply (read only).
export function RunPanel() {
	const id = useRunChat();
	if (!id)
		return (
			<p className="p-6 text-center text-sm text-muted-foreground">
				Pick a run to see it here.
			</p>
		);
	return <SavedChat key={id} id={id} embedded />;
}

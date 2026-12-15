"use client";

import { type UseEveAgentOptions, useEveAgent } from "eve/react";
// Routines belong to an agent: its runs show in its chat and in the right panel.
import { ClockIcon, PlusIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { Streamdown } from "streamdown";
import {
	AssistantMessage,
	StepFace,
	UserMessage,
} from "@/components/chat/messages";
import { SavedChat, useSavedChat } from "@/components/chat/saved-chat";
import { startOrder } from "@/components/chat/split-turn";
import { when } from "@/components/chat-history";
import { Badge } from "@/components/ui/badge";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
import { Glide } from "@/components/ui/glide";
import { Message, MessageContent } from "@/components/ui/message";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
	TraceCollapsible,
	TraceCollapsibleContent,
	TraceCollapsibleTrigger,
} from "@/components/ui/trace";
import { getToken } from "@/lib/auth-client";
import {
	openRun,
	pickRoutine,
	useChatId,
	usePickedRoutine,
	useRunChat,
} from "@/lib/chat-ui";
import { cn } from "@/lib/utils";
import { CreateRoutineDialog } from "./create-dialog";
import { type AgentRun, useAgentRuns, useRoutines } from "./data";
import { RoutinePage } from "./routine-page";
import { RoutineTile } from "./routine-tile";
import { describeTiming, type Repeat } from "./timing";

type Filter = "all" | "active" | "paused";

// 14 tiny bars, one per day, from the agent's latest runs already loaded (no request).
// shortcut: those are the agent's last 50 runs, so a very busy routine's older days show low.
function Spark({ runs }: { runs: AgentRun[] }) {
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

const STATUS: Record<AgentRun["status"], string> = {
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

// The run's own messages, drawn like any turn (Steps and all) from its saved events.
function RunTurn({ run }: { run: AgentRun }) {
	const saved = useSavedChat(run.chatId, true);
	if (!saved?.sessionId) return <RunSummary run={run} />;
	return <RunMessages saved={saved} sessionId={saved.sessionId} />;
}

function RunMessages({
	saved,
	sessionId,
}: {
	saved: NonNullable<ReturnType<typeof useSavedChat>>;
	sessionId: string;
}) {
	// Read only: never follows or resumes the run.
	const agent = useEveAgent({
		auth: { bearer: async () => (await getToken()) ?? "" },
		initialSession: saved.session ?? { sessionId, streamIndex: 0 },
		initialEvents: saved.events as UseEveAgentOptions["initialEvents"],
		followWhile: () => false,
	});
	const order = startOrder(agent.events);
	// Run ids repeat across sessions (turn_0…): prefix them so a run's Steps don't open the chat's.
	const messages = useMemo(
		() => agent.messages.map((m) => ({ ...m, id: `run:${sessionId}:${m.id}` })),
		[agent.messages, sessionId],
	);
	return messages.map((m) =>
		m.role === "user" ? (
			<UserMessage key={m.id} message={m} />
		) : (
			<AssistantMessage
				key={m.id}
				message={m}
				streaming={false}
				order={order}
			/>
		),
	);
}

// Until the run's events load (or while it runs): its input, step names and reply.
function RunSummary({ run }: { run: AgentRun }) {
	const steps = run.steps ?? [];
	return (
		<>
			<Message align="end">
				<MessageContent className="items-end gap-1.5">
					{run.input && (
						<Bubble align="end" variant="muted">
							<BubbleContent className="line-clamp-8 whitespace-pre-wrap">
								{run.input}
							</BubbleContent>
						</Bubble>
					)}
				</MessageContent>
			</Message>
			<Message>
				<MessageContent className="gap-3">
					<TraceCollapsible>
						<TraceCollapsibleTrigger className="gap-2">
							<StepFace state="idle" />
							<span className="text-sm">Steps</span>
							<span className="text-sm tabular-nums">{steps.length}</span>
						</TraceCollapsibleTrigger>
						<TraceCollapsibleContent className="flex flex-col gap-1.5 text-sm">
							{steps.length ? (
								steps.map((label, i) => (
									// biome-ignore lint/suspicious/noArrayIndexKey: labels can repeat; the list never reorders
									<span key={i}>{label}</span>
								))
							) : (
								<span>No tool steps.</span>
							)}
						</TraceCollapsibleContent>
					</TraceCollapsible>
					{run.reply && (
						<div className="text-sm leading-relaxed">
							<Streamdown>{run.reply}</Streamdown>
						</div>
					)}
				</MessageContent>
			</Message>
		</>
	);
}

const TRIGGER: Record<string, string> = {
	schedule: "Scheduled",
	event: "App event",
	test: "Test run",
	agent: "Started by the agent",
};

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

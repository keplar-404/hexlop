"use client";

import { type UseEveAgentOptions, useEveAgent } from "eve/react";
// Routines belong to an agent: its runs show in its chat and in the right panel.
import { ClockIcon, PlusIcon, ZapIcon } from "lucide-react";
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
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
import { Message, MessageContent } from "@/components/ui/message";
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

const REPEAT_LABEL: Record<string, string> = {
	once: "Once",
	daily: "Daily",
	weekdays: "Weekdays",
	weekly: "Weekly",
	monthly: "Monthly",
};

// "Daily · 9:00 AM", "On event", or "Paused".
function schedule(r: { enabled: boolean; startAt: string; repeat: string }) {
	if (!r.enabled) return "Paused";
	if (!r.startAt) return "On event";
	const [h, m] = r.startAt.slice(11, 16).split(":").map(Number);
	const time = `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
	return `${REPEAT_LABEL[r.repeat] ?? r.repeat} · ${time}`;
}

// Scheduled: its run time; event: the app it watches (white tile: dark logos stay visible).
function RoutineTile({
	r,
}: {
	r: { enabled: boolean; startAt: string; app: string | null };
}) {
	return (
		<span
			className={cn(
				"grid size-9 shrink-0 place-items-center rounded-xl",
				r.startAt
					? "bg-primary/15 font-semibold text-[11px] text-primary tabular-nums"
					: r.app
						? "bg-white p-1.5"
						: "bg-amber-400/15 text-amber-400",
				!r.enabled && "opacity-40",
			)}
		>
			{r.startAt ? (
				r.startAt.slice(11, 16)
			) : r.app ? (
				// biome-ignore lint/performance/noImgElement: tiny remote app logo
				<img
					src={`https://logos.composio.dev/api/${r.app}`}
					alt=""
					className="size-full object-contain"
				/>
			) : (
				<ZapIcon />
			)}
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
			<span className="-mt-3 flex gap-3 text-xs">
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
	// A routine picked here opens in this tab: the user stays in the agent's chat.
	const picked = usePickedRoutine();
	if (!agentId)
		return (
			<p className="p-6 text-center text-sm text-muted-foreground">
				Open an agent's chat to see its routines.
			</p>
		);
	const mine = data?.routines.filter((r) => r.agentId === agentId) ?? [];
	if (picked && mine.some((r) => r.id === picked))
		return <RoutinePage id={picked} onBack={() => pickRoutine(undefined)} />;
	return (
		<div className="flex w-full flex-col gap-3 p-3">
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
				<p className="text-sm text-muted-foreground">
					No routines yet. Ask this agent, e.g. "every morning at 9, check …",
					or add one here.
				</p>
			)}
			{mine.map((r) => (
				<div key={r.id} className="overflow-hidden rounded-xl border">
					<button
						type="button"
						onClick={() => pickRoutine(r.id)}
						className="flex w-full items-center gap-3 bg-card p-3 text-left hover:bg-accent"
					>
						<RoutineTile r={r} />
						<span className="min-w-0 flex-1">
							<span className="block truncate font-medium">{r.name}</span>
							<span className="block text-xs text-muted-foreground">
								{schedule(r)}
							</span>
						</span>
						{r.needs > 0 && (
							<span
								className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 font-semibold text-[11px] text-primary-foreground tabular-nums"
								title={`${r.needs} need you`}
							>
								{r.needs}
							</span>
						)}
					</button>
					{runs
						?.filter((x) => x.routineId === r.id)
						.slice(0, 10)
						.map((x) => (
							<button
								key={x.id}
								type="button"
								onClick={() => openRun(x.chatId)}
								className="flex w-full items-center gap-2 border-t px-3 py-2 text-left text-sm hover:bg-accent"
							>
								<span className="flex-1 truncate">{when(x.startedAt)}</span>
								<RunStatus run={x} />
							</button>
						))}
				</div>
			))}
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

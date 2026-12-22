"use client";
import { MessageSquareTextIcon } from "lucide-react";
import { useContext, useEffect, useRef, useState } from "react";
import { BotAvatar, usePetted } from "@/components/bot-avatar";
import {
	Trace,
	TraceCollapsible,
	TraceCollapsibleContent,
	TraceCollapsibleTrigger,
	TraceDescription,
	TraceLine,
	TraceTitle,
} from "@/components/ui/trace";
import { ChatFace, useChatAvatarRef } from "@/lib/avatar";
import { useManualOpen } from "@/lib/chat-ui";
import { clock, useElapsed } from "./message-time";
import type { Step } from "./split-turn";
import { SubagentRow } from "./subagents";
import { ReasoningRow, ToolRow } from "./tool-row";

// The agent itself shows what it's doing: live only while the turn runs or waits.
export function StepFace({
	state,
}: {
	state: "idle" | "thinking" | "working" | "waiting" | "blocked" | "done";
}) {
	const chatId = useContext(ChatFace);
	const avatar = useChatAvatarRef(chatId);
	const [petted, pet] = usePetted();
	// Always live: it acts out the turn's state, looking straight out (it doesn't follow the cursor).
	// ponytail: one live face per turn; the shared loop pauses off-screen ones.
	return (
		<span className="contents" {...pet}>
			<BotAvatar
				chatId={chatId ?? "new"}
				avatar={avatar}
				size={44}
				live
				lookAt={LOOK_AHEAD}
				state={state}
				mood={petted || state === "done" ? "happy" : undefined}
			/>
		</span>
	);
}

const LOOK_AHEAD = { x: 0, y: 0 };

// What the face acts out: the last step decides while the turn runs.
function faceState(
	steps: Step[],
	running: boolean,
	waiting: boolean,
	justDone: boolean,
	failed: boolean,
	answered: boolean,
) {
	if (waiting) return "waiting";
	// The turn itself errored (e.g. the model was rate-limited): never the happy face.
	if (failed && !running) return "blocked";
	const tools = steps.filter((p) => p.type === "tool");
	if (running) {
		const last = steps.filter((p) => p.type !== "text").at(-1);
		return last?.type === "tool" &&
			!("output" in last && last.output) &&
			!last.error
			? "working"
			: "thinking";
	}
	// A failed step the agent recovered from isn't a failed turn.
	if (!answered && tools.some((p) => p.error)) return "blocked";
	return justDone ? "done" : "idle";
}

export function Steps({
	id,
	steps,
	running,
	failed = false,
	answered = false,
}: {
	id: string;
	steps: Step[];
	running: boolean;
	failed?: boolean;
	answered?: boolean;
}) {
	const [manual, setManual] = useManualOpen(`steps:${id}`);
	const waiting = steps.some(
		(p) =>
			(p.type === "tool" && p.interaction?.status === "open") ||
			(p.type === "interaction" && p.status === "open"),
	);
	const open = manual ?? (running || waiting);
	const secs = useElapsed(running, id === "pending");
	const count = steps.filter((p) => p.type !== "text").length;
	// A short celebration when this turn finishes while you watch.
	const [justDone, setJustDone] = useState(false);
	const wasRunning = useRef(running);
	useEffect(() => {
		if (wasRunning.current && !running) {
			setJustDone(true);
			const t = setTimeout(() => setJustDone(false), 6000);
			wasRunning.current = running;
			return () => clearTimeout(t);
		}
		wasRunning.current = running;
	}, [running]);
	return (
		<Trace>
			<TraceCollapsible open={open} onOpenChange={setManual}>
				{/* The face is outside: only "Steps", the count and the chevron open the rows. */}
				<div className="flex w-fit max-w-full min-w-0 items-center gap-1">
					<StepFace
						state={faceState(
							steps,
							running,
							waiting,
							justDone,
							failed,
							answered,
						)}
					/>
					<TraceCollapsibleTrigger className="h-7 rounded-full border bg-muted/40 pr-1.5 pl-3 hover:bg-muted">
						<TraceLine
							status={running ? "running" : undefined}
							className="gap-1.5 text-xs font-medium"
						>
							<TraceTitle>
								{running
									? "Deep diving"
									: count > 0
										? `${count} ${count === 1 ? "step" : "steps"}`
										: "Steps"}
							</TraceTitle>
							{running ? (
								<TraceDescription className="font-mono">
									{clock(secs)}
								</TraceDescription>
							) : (
								secs >= 1 && (
									<TraceDescription>· {Math.round(secs)}s</TraceDescription>
								)
							)}
						</TraceLine>
					</TraceCollapsibleTrigger>
				</div>
				<span role="status" className="sr-only">
					{running ? "Working" : ""}
				</span>
				<TraceCollapsibleContent className="mt-2 mb-4 ml-16 flex flex-col gap-2.5 border-l-0 pl-5 [&>*]:relative [&>*]:before:absolute [&>*]:before:top-[7px] [&>*]:before:-left-5 [&>*]:before:size-1.5 [&>*]:before:rounded-full [&>*]:before:bg-muted-foreground [&>[data-result=ok]]:before:bg-emerald-500 [&>[data-result=failed]]:before:bg-destructive [&>*]:after:absolute [&>*]:after:top-[17px] [&>*]:after:-bottom-[13px] [&>*]:after:-left-[17.5px] [&>*]:after:w-px [&>*]:after:bg-muted-foreground/35 [&>*:last-child]:after:hidden">
					{steps.map((p, i) =>
						p.type === "reasoning" ? (
							<ReasoningRow
								key={p.id ?? `r${i}`}
								k={`${id}:r:${p.id ?? i}`}
								text={p.text}
								running={p.state === "streaming"}
							/>
						) : p.type === "tool" && p.name === "agent" ? (
							<SubagentRow key={p.callId} part={p} ToolRow={ToolRow} />
						) : p.type === "tool" ? (
							<ToolRow key={p.callId} part={p} />
						) : p.type === "interaction" ? null : (
							p.text.trim() && (
								<div
									key={p.id ?? `t${i}`}
									className="flex gap-2 text-xs text-muted-foreground"
								>
									<MessageSquareTextIcon className="mt-0.5 size-3.5 shrink-0" />
									<p className="min-w-0 whitespace-pre-wrap italic">
										{p.text.trim()}
									</p>
								</div>
							)
						),
					)}
				</TraceCollapsibleContent>
			</TraceCollapsible>
		</Trace>
	);
}

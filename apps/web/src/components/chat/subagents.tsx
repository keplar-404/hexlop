"use client";

import { AS_MEMBER } from "@repo/shared/groups-input";
import type { EveToolPart } from "eve/react";
import { BotIcon, LoaderCircleIcon, MessageSquareTextIcon } from "lucide-react";
import { Streamdown } from "streamdown";
import { Badge } from "@/components/ui/badge";
import {
	TraceCollapsible,
	TraceCollapsibleContent,
	TraceCollapsibleTrigger,
	TraceDescription,
	TraceIcon,
	TraceLine,
	TraceTitle,
} from "@/components/ui/trace";
import { useManualOpen } from "@/lib/chat-ui";
import { RUNNING } from "./message-time";
import { splitTurn } from "./split-turn";
import { childMessages, STATUS, statusOf } from "./subagent-status";
import { useSource } from "./subagent-store";

export function SubagentRow({
	part,
	ToolRow,
}: {
	part: EveToolPart;
	ToolRow: (p: { part: EveToolPart }) => React.ReactNode;
}) {
	const running = RUNNING.has(part.state);
	const agent = useSource();
	const [manual, setManual] = useManualOpen(`agent:${part.callId}`);
	const input = (part.input ?? {}) as { message?: unknown; taskId?: unknown };
	const task =
		typeof input.message === "string"
			? input.message
			: part.state === "streaming"
				? part.inputText
				: "";
	const status = statusOf(part, running);
	const messages = childMessages(agent, part.callId);
	const steps = messages.flatMap((m) => splitTurn(m.parts).steps);
	const result =
		typeof part.output === "string"
			? part.output
			: (messages.at(-1) && splitTurn(messages.at(-1)?.parts ?? []).reply) ||
				undefined;
	const tools = steps.filter((s) => s.type === "tool").length;
	return (
		<TraceCollapsible
			open={manual ?? status === "working"}
			onOpenChange={setManual}
			className="rounded-lg border bg-card/50 p-2.5"
		>
			<TraceCollapsibleTrigger>
				<TraceLine status={status === "failed" ? "error" : undefined}>
					<TraceIcon>
						{status === "working" ? (
							<LoaderCircleIcon className="animate-spin" />
						) : (
							<BotIcon />
						)}
					</TraceIcon>
					<TraceTitle>
						{/* In a group chat the helper is a member: show its name. */}
						{(typeof input.message === "string" &&
							AS_MEMBER.exec(input.message)?.[1]) ||
							(typeof input.taskId === "string"
								? "Helper (follow-up)"
								: "Helper")}
					</TraceTitle>
					<Badge variant={STATUS[status].variant}>{STATUS[status].label}</Badge>
					{tools > 0 && (
						<TraceDescription>
							{tools} step{tools === 1 ? "" : "s"}
						</TraceDescription>
					)}
				</TraceLine>
			</TraceCollapsibleTrigger>
			{task && (
				<p className="mt-1.5 line-clamp-2 pl-6 text-xs text-muted-foreground">
					{task}
				</p>
			)}
			<TraceCollapsibleContent className="mt-2 flex flex-col gap-2 border-l pl-4">
				{steps.map((s, i) =>
					s.type === "tool" ? (
						<ToolRow key={s.callId} part={s} />
					) : s.type === "text" && s.text.trim() ? (
						<div
							// biome-ignore lint/suspicious/noArrayIndexKey: narration has no id
							key={`t${i}`}
							className="flex gap-2 text-xs text-muted-foreground"
						>
							<MessageSquareTextIcon className="mt-0.5 size-3.5 shrink-0" />
							<p className="min-w-0 whitespace-pre-wrap italic">
								{s.text.trim()}
							</p>
						</div>
					) : null,
				)}
				{status === "working" && steps.length === 0 && (
					<p className="text-xs text-muted-foreground">Starting…</p>
				)}
				{part.error && (
					<p className="text-xs text-destructive">{part.error.message}</p>
				)}
				{result && status !== "working" && (
					<Streamdown className="min-w-0 text-sm leading-relaxed">
						{result}
					</Streamdown>
				)}
			</TraceCollapsibleContent>
		</TraceCollapsible>
	);
}

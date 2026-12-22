"use client";

import { type UseEveAgentOptions, useEveAgent } from "eve/react";
import { useMemo } from "react";
import { Streamdown } from "streamdown";
import { AssistantMessage } from "@/components/chat/messages";
import { useSavedChat } from "@/components/chat/saved-chat-data";
import { startOrder } from "@/components/chat/split-turn";
import { StepFace } from "@/components/chat/step-face";
import { UserMessage } from "@/components/chat/user-message";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Message, MessageContent } from "@/components/ui/message";
import {
	TraceCollapsible,
	TraceCollapsibleContent,
	TraceCollapsibleTrigger,
} from "@/components/ui/trace";
import { getToken } from "@/lib/auth-client";
import type { AgentRun } from "./data";

// The run's own messages, drawn like any turn (Steps and all) from its saved events.
export function RunTurn({ run }: { run: AgentRun }) {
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
export function RunSummary({ run }: { run: AgentRun }) {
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

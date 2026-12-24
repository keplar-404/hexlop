"use client";
import type { EveMessage } from "eve/react";
import { memo } from "react";
import {
	Message,
	MessageContent,
	MessageFooter,
} from "@/components/ui/message";
import { useManualOpen } from "@/lib/chat-ui";
import { Actions } from "./message-actions";
import { MessageMedia } from "./message-media";
import { isRunning } from "./message-time";
import { ReplyText } from "./reply-text";
import { SettledRequests } from "./settled-requests";
import { SourceList, SourcesToggle } from "./source-list";
import { turnSources } from "./sources";
import { memberReplies, type StartOrder, splitTurn } from "./split-turn";
import { StepFace } from "./step-face";
import { Steps } from "./steps";

// Settled rows skip re-render: `order` is rebuilt every render but only matters while streaming.
export const AssistantMessage = memo(
	AssistantMessageView,
	(a, b) =>
		a.message === b.message &&
		a.streaming === b.streaming &&
		a.speaker === b.speaker &&
		a.failed === b.failed &&
		a.retry === b.retry &&
		(!b.streaming || a.order === b.order),
);
function AssistantMessageView({
	message,
	streaming,
	order,
	speaker,
	failed,
	retry,
}: {
	message: EveMessage;
	streaming: boolean;
	order?: StartOrder;
	// Group chat: who answered, shown by the face when the turn has no Steps block.
	speaker?: string;
	failed?: boolean;
	// The last answer: what the user asked, to ask it again.
	retry?: string;
}) {
	const turn = splitTurn(message.parts, order);
	const steps = turn.steps;
	// Group chat: members answer in their own words; the Admin's text shows only when none did.
	const members = memberReplies(steps);
	const reply = members.length ? "" : turn.reply;
	const copy = members.length
		? members.map((m) => `${m.name}: ${m.text}`).join("\n\n")
		: reply;
	const running = streaming || steps.some(isRunning);
	const sources = streaming ? [] : turnSources(message.parts, copy);
	const [cited, setCited] = useManualOpen(`sources:${message.id}`);
	const content = (
		<>
			<SettledRequests parts={message.parts} />
			{members.map((m) => (
				<div key={m.id} className="flex flex-col gap-1">
					<span className="text-xs font-medium text-muted-foreground">
						{m.name}
					</span>
					<ReplyText text={m.text} />
				</div>
			))}
			{reply && <ReplyText text={reply} streaming={streaming} />}
			<MessageMedia parts={message.parts} />
			{!streaming && copy && (
				<MessageFooter className="-mt-1 -ml-1 gap-1.5 px-0">
					<Actions text={copy} retry={retry} />
					{sources.length > 0 && (
						<SourcesToggle
							sources={sources}
							open={!!cited}
							onToggle={() => setCited(!cited)}
						/>
					)}
				</MessageFooter>
			)}
			{cited && <SourceList sources={sources} />}
		</>
	);
	return (
		<Message>
			<MessageContent className="gap-3">
				{running || steps.length > 0 ? (
					<>
						<Steps
							id={message.id}
							steps={steps}
							running={running}
							failed={failed || message.metadata?.status === "failed"}
							answered={!!copy}
						/>
						{/* Under the steps, lined up with them (avatar 44px + 4px gap). */}
						<div className="-mt-3 flex min-w-0 flex-col gap-3 pl-12">
							{content}
						</div>
					</>
				) : (
					// No steps: the answer takes their place beside the face.
					<div className="flex min-w-0 items-start gap-1">
						<StepFace state="idle" />
						<div className="flex min-w-0 flex-1 flex-col gap-3 pt-2.5">
							{speaker && (
								<span className="-mb-2 text-xs font-medium text-muted-foreground">
									{speaker}
								</span>
							)}
							{content}
						</div>
					</div>
				)}
			</MessageContent>
		</Message>
	);
}

export function PendingAssistant() {
	return (
		<Message>
			<MessageContent>
				<Steps id="pending" steps={[]} running />
			</MessageContent>
		</Message>
	);
}

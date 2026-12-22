"use client";

import type { Interaction, SessionView } from "eve/events";
import { openInteractions } from "eve/events";
import type { UseEveAgentReturn } from "eve/react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAgentDrafts } from "@/features/routines/agent-drafts";
import { ApprovalStack, type StackItem } from "./approval-stack";
import { Approval } from "./request-approval";
import { ConnectApp, SignIn } from "./request-connect";
import { Question } from "./request-question";

type Answers = Parameters<UseEveAgentReturn["respond"]>[0];
export type Answer = (answers: Answers) => Promise<unknown> | undefined;

// What the chat waits on: its open requests, and its routines' drafts (`chatId`).
export function OpenRequests({
	view,
	onAnswer,
	chatId,
}: {
	view: SessionView;
	onAnswer: Answer;
	chatId?: string;
}) {
	const [at, setAt] = useState(0);
	// One step can ask several approvals; eve resumes once all are answered. An answered one
	// stays open until then (with its `answer`), so skip it and the next comes to the front.
	const open = openInteractions(view).filter((i) => !i.answer);
	const drafts = useAgentDrafts(chatId);
	const isQuestion = (i: Interaction) =>
		i.call?.name !== "connect_app" &&
		!(i.request.kind === "approval" && i.request.options?.length) &&
		i.request.kind !== "sign-in";
	// Questions show one at a time, with arrows to step between them.
	const questions = open.filter(isQuestion);
	const shown = Math.min(at, questions.length - 1);
	const q = questions[shown];
	// Approvals, sign-ins and routine drafts share one stack; questions step through below.
	const cards: StackItem[] = [
		...open.flatMap((i): StackItem[] => {
			const label = i.request.title ?? i.request.prompt;
			if (i.call?.name === "connect_app")
				return [
					{
						key: i.interactionId,
						label,
						node: <ConnectApp request={i} onAnswer={onAnswer} />,
					},
				];
			if (i.request.kind === "approval" && i.request.options?.length)
				return [
					{
						key: i.interactionId,
						label,
						node: <Approval request={i} onAnswer={onAnswer} />,
					},
				];
			if (i.request.kind === "sign-in")
				return [{ key: i.interactionId, label, node: <SignIn request={i} /> }];
			return [];
		}),
		...drafts.items,
	];
	if (!cards.length && !q) return drafts.dialog;
	return (
		<div className="flex min-w-0 flex-col gap-2">
			<ApprovalStack items={cards} />
			{drafts.dialog}
			{q && (
				<Question
					key={q.interactionId}
					request={q}
					onAnswer={onAnswer}
					nav={
						questions.length > 1 && (
							<div className="mr-auto flex items-center gap-1 text-xs text-muted-foreground">
								<Button
									type="button"
									size="icon-sm"
									variant="ghost"
									aria-label="Previous question"
									disabled={shown === 0}
									onClick={() => setAt(shown - 1)}
								>
									<ChevronLeftIcon />
								</Button>
								<span className="tabular-nums">
									{shown + 1} / {questions.length}
								</span>
								<Button
									type="button"
									size="icon-sm"
									variant="ghost"
									aria-label="Next question"
									disabled={shown === questions.length - 1}
									onClick={() => setAt(shown + 1)}
								>
									<ChevronRightIcon />
								</Button>
							</div>
						)
					}
				/>
			)}
		</div>
	);
}

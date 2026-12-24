"use client";

import type { Interaction, SessionView } from "eve/events";
import { openInteractions } from "eve/events";
import type { UseEveAgentReturn } from "eve/react";
import { useEffect, useRef } from "react";
import { useAgentDrafts } from "@/features/routines/agent-drafts";
import { ApprovalStack, type StackItem } from "./approval-stack";
import { QuestionCard } from "./question-card";
import { Approval } from "./request-approval";
import { ConnectApp, SignIn } from "./request-connect";

type Answers = Parameters<UseEveAgentReturn["respond"]>[0];
export type Answer = (answers: Answers) => Promise<unknown> | undefined;

// eve's "usage limit" prompt, from before it was turned off (agent.ts): it stays open and holds the chat
// until someone presses Continue. Credits are the limit, so it is answered here and never shown.
function useContinue(id: string | undefined, onAnswer: Answer) {
	const sent = useRef<string>(undefined);
	useEffect(() => {
		if (!id || sent.current === id) return;
		sent.current = id;
		void onAnswer([{ interactionId: id, optionId: "approve" }]);
	}, [id, onAnswer]);
}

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
	// One step can ask several approvals; eve resumes once all are answered. An answered one
	// stays open until then (with its `answer`), so skip it and the next comes to the front.
	const all = openInteractions(view).filter((i) => !i.answer);
	const open = all.filter((i) => i.request.kind !== "budget");
	useContinue(
		all.find((i) => i.request.kind === "budget")?.interactionId,
		onAnswer,
	);
	const drafts = useAgentDrafts(chatId);
	const isQuestion = (i: Interaction) =>
		i.call?.name !== "connect_app" &&
		!(i.request.kind === "approval" && i.request.options?.length) &&
		i.request.kind !== "sign-in";
	const questions = open.filter(isQuestion);
	// Approvals, sign-ins and routine drafts share one stack; questions share one card below.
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
	if (!cards.length && !questions.length) return drafts.dialog;
	return (
		<div className="flex min-w-0 flex-col gap-2">
			<ApprovalStack items={cards} />
			{drafts.dialog}
			{questions.length > 0 && (
				<QuestionCard
					key={questions[0].turnId}
					questions={questions}
					onAnswer={onAnswer}
				/>
			)}
		</div>
	);
}

"use client";

import type { Interaction, SessionView } from "eve/events";
import { openInteractions } from "eve/events";
import type { UseEveAgentReturn } from "eve/react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Approval } from "./request-approval";
import { ConnectApp, SignIn } from "./request-connect";
import { Question } from "./request-question";

type Answers = Parameters<UseEveAgentReturn["respond"]>[0];
export type Answer = (answers: Answers) => Promise<unknown> | undefined;

export function OpenRequests({
	view,
	onAnswer,
}: {
	view: SessionView;
	onAnswer: Answer;
}) {
	const [at, setAt] = useState(0);
	const open = openInteractions(view);
	if (open.length === 0) return null;
	const isQuestion = (i: Interaction) =>
		i.call?.name !== "connect_app" &&
		!(i.request.kind === "approval" && i.request.options?.length) &&
		i.request.kind !== "sign-in";
	// Questions show one at a time, with arrows to step between them.
	const questions = open.filter(isQuestion);
	const shown = Math.min(at, questions.length - 1);
	const q = questions[shown];
	return (
		<div className="flex min-w-0 flex-col gap-2">
			{open.map((i) =>
				i.call?.name === "connect_app" ? (
					<ConnectApp key={i.interactionId} request={i} onAnswer={onAnswer} />
				) : i.request.kind === "approval" && i.request.options?.length ? (
					<Approval key={i.interactionId} request={i} onAnswer={onAnswer} />
				) : i.request.kind === "sign-in" ? (
					<SignIn key={i.interactionId} request={i} />
				) : null,
			)}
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

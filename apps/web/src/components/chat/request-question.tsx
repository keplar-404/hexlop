"use client";

import type { Interaction } from "eve/events";
import { LoaderCircleIcon } from "lucide-react";
import { useState } from "react";
import {
	Questionnaire,
	QuestionnaireActions,
	QuestionnaireChoice,
	QuestionnaireChoiceDescription,
	QuestionnaireChoices,
	QuestionnaireDescription,
	QuestionnaireInput,
	QuestionnaireItem,
	QuestionnaireSubmit,
	QuestionnaireTitle,
} from "@/components/ui/questionnaire";
import type { Answer } from "./open-requests";

export function Question({
	request: { interactionId, request },
	onAnswer,
	nav,
}: {
	request: Interaction;
	onAnswer: Answer;
	nav?: React.ReactNode;
}) {
	const options = request.options ?? [];
	const freeform = request.allowFreeform || options.length === 0;
	const [sending, setSending] = useState(false);
	return (
		<Questionnaire
			className="min-w-0 rounded-lg border bg-card p-4"
			items={[
				{
					name: "answer",
					required: true,
					choices: options.map((o) => ({ value: o.id })),
				},
			]}
			onSubmit={(e) => {
				e.preventDefault();
				const value = String(new FormData(e.currentTarget).get("answer") ?? "");
				const picked = options.some((o) => o.id === value);
				if (sending) return;
				setSending(true);
				onAnswer([
					picked
						? { interactionId, optionId: value }
						: { interactionId, text: value },
				])?.catch(() => setSending(false));
			}}
		>
			<QuestionnaireItem name="answer" required>
				<QuestionnaireTitle>
					{request.title ?? request.prompt}
				</QuestionnaireTitle>
				{request.title && (
					<QuestionnaireDescription>{request.prompt}</QuestionnaireDescription>
				)}
				<QuestionnaireChoices>
					{options.map((o) => (
						<QuestionnaireChoice key={o.id} value={o.id}>
							{o.label}
							{o.description && (
								<QuestionnaireChoiceDescription>
									{o.description}
								</QuestionnaireChoiceDescription>
							)}
						</QuestionnaireChoice>
					))}
					{freeform && (
						<QuestionnaireInput
							aria-label="Your answer"
							placeholder="Type your answer…"
						/>
					)}
				</QuestionnaireChoices>
			</QuestionnaireItem>
			<QuestionnaireActions>
				{nav}
				<QuestionnaireSubmit disabled={sending}>
					{sending && <LoaderCircleIcon className="animate-spin" />}
					{sending ? "Sending…" : "Send"}
				</QuestionnaireSubmit>
			</QuestionnaireActions>
		</Questionnaire>
	);
}

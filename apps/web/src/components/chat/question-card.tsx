"use client";
// The agent's questions on one card, one at a time (adapted from Beautiful UI, see
// THIRD_PARTY_NOTICES.md). The answers go together: until then every one can be changed.
import type { Interaction } from "eve/events";
import { useRef, useState } from "react";
import type { Answer } from "./open-requests";
import { QuestionFooter } from "./question-footer";
import { type Given, QuestionItem } from "./question-item";
import { EASE, still } from "./stack-motion";

// Long enough to see the pick land before the next question slides in.
const ADVANCE_MS = 420;

export function QuestionCard({
	questions,
	onAnswer,
}: {
	questions: Interaction[];
	onAnswer: Answer;
}) {
	const [at, setAt] = useState(0);
	const [down, setDown] = useState(true);
	const [given, setGiven] = useState<Record<string, Given>>({});
	const [sending, setSending] = useState(false);
	const box = useRef<HTMLDivElement>(null);
	const next = useRef<ReturnType<typeof setTimeout>>(undefined);
	const shown = Math.min(at, questions.length - 1);
	const q = questions[shown];
	const last = shown === questions.length - 1;
	const has = (i: Interaction) => {
		const g = given[i.interactionId];
		return !!(g?.optionId || g?.text?.trim());
	};
	const missing = questions.findIndex((i) => !has(i));

	const go = (to: number) => {
		clearTimeout(next.current);
		const el = box.current;
		const from = el?.offsetHeight;
		setDown(to > shown);
		setAt(to);
		// The card grows or shrinks to the new question instead of jumping.
		requestAnimationFrame(() => {
			if (el && from && !still())
				el.animate(
					[{ height: `${from}px` }, { height: `${el.offsetHeight}px` }],
					{ duration: 260, easing: EASE },
				);
		});
	};

	// Enter or the button: on to the next open question, or send them all.
	function submit() {
		if (sending || !has(q)) return;
		if (missing >= 0) return go(missing);
		clearTimeout(next.current);
		setSending(true);
		onAnswer(
			questions.map(({ interactionId }) => {
				const g = given[interactionId];
				return g.optionId
					? { interactionId, optionId: g.optionId }
					: { interactionId, text: (g.text ?? "").trim() };
			}),
		)?.catch(() => setSending(false));
	}

	return (
		<form
			aria-label="The agent asks"
			className="animate-in overflow-hidden rounded-xl border bg-card shadow-md fade-in slide-in-from-bottom-2 motion-reduce:animate-none"
			onSubmit={(e) => {
				e.preventDefault();
				submit();
			}}
		>
			<div ref={box} className="overflow-hidden" aria-live="polite">
				<QuestionItem
					key={q.interactionId}
					request={q}
					from={down ? "below" : "above"}
					given={given[q.interactionId]}
					disabled={sending}
					onGive={(g) => {
						setGiven((all) => ({ ...all, [q.interactionId]: g }));
						clearTimeout(next.current);
						if (g.optionId && !last)
							next.current = setTimeout(() => go(shown + 1), ADVANCE_MS);
					}}
				/>
			</div>
			<QuestionFooter
				at={shown}
				count={questions.length}
				go={go}
				ready={has(q)}
				sends={missing < 0 || (missing === shown && last)}
				sending={sending}
			/>
		</form>
	);
}

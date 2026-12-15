"use client";

import type { Interaction, SessionView } from "eve/events";
import { openInteractions } from "eve/events";
import type { UseEveAgentReturn } from "eve/react";
import {
	ChevronLeftIcon,
	ChevronRightIcon,
	LoaderCircleIcon,
	ShieldCheckIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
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
import { api } from "@/lib/api";

type Answers = Parameters<UseEveAgentReturn["respond"]>[0];
type Answer = (answers: Answers) => Promise<unknown> | undefined;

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

function Approval({
	request: { interactionId, request, call },
	onAnswer,
}: {
	request: Interaction;
	onAnswer: Answer;
}) {
	const [sending, setSending] = useState<string>();
	const options = request.options ?? [];
	const action = (request.title ?? request.prompt)
		.replace(/^Approve\s+/i, "")
		.replace(/\?$/, "");
	const yes = (label: string) => /^(approve|allow|yes)/i.test(label);
	const input =
		call?.input != null && JSON.stringify(call.input) !== "{}"
			? JSON.stringify(call.input, null, 2)
			: null;
	return (
		<div className="flex flex-col gap-3 rounded-xl border bg-card p-3.5 shadow-xs">
			<div className="flex items-start gap-3">
				<span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
					<ShieldCheckIcon className="size-4" />
				</span>
				<div className="flex min-w-0 flex-1 flex-col gap-0.5">
					<p className="text-sm font-medium">Allow this action?</p>
					<p className="truncate text-sm text-muted-foreground">{action}</p>
				</div>
				<div className="flex shrink-0 gap-2">
					{[...options]
						.sort((a, b) => Number(yes(a.label)) - Number(yes(b.label)))
						.map((o) => (
							<Button
								key={o.id}
								size="sm"
								variant={yes(o.label) ? "default" : "outline"}
								disabled={!!sending}
								onClick={() => {
									setSending(o.id);
									onAnswer([{ interactionId, optionId: o.id }])?.catch(() =>
										setSending(undefined),
									);
								}}
							>
								{sending === o.id && (
									<LoaderCircleIcon className="animate-spin" />
								)}
								{o.label}
							</Button>
						))}
				</div>
			</div>
			{input && (
				<details className="group rounded-lg border bg-muted/40 text-xs">
					<summary className="flex cursor-pointer list-none items-center gap-1.5 px-3 py-2 text-muted-foreground select-none hover:text-foreground">
						<ChevronRightIcon className="size-3.5 transition-transform group-open:rotate-90" />
						Details
					</summary>
					<pre className="max-h-48 overflow-auto border-t px-3 py-2 font-mono whitespace-pre-wrap break-all">
						{input}
					</pre>
				</details>
			)}
		</div>
	);
}

function Question({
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

function SignIn({ request: { request } }: { request: Interaction }) {
	const s = request.signIn;
	return (
		<div className="flex items-center gap-3 rounded-lg border bg-card p-3">
			<p className="min-w-0 flex-1 text-sm">
				{s?.instructions ?? request.prompt}
			</p>
			{s?.url && (
				<Button
					size="sm"
					nativeButton={false}
					render={<a href={s.url} target="_blank" rel="noopener noreferrer" />}
				>
					Sign in
				</Button>
			)}
		</div>
	);
}

function ConnectApp({
	request: { interactionId, call },
	onAnswer,
}: {
	request: Interaction;
	onAnswer: Answer;
}) {
	const slug = String(
		(call?.input as { app?: unknown } | undefined)?.app ?? "",
	);
	const [app, setApp] = useState<{
		name: string;
		logo: string | null;
		connected: boolean;
	}>();
	const [busy, setBusy] = useState(false);
	// Guards against React running the check effect twice in dev.
	const answered = useRef(false);
	const answer = (optionId: "connected" | "cancel") => {
		if (answered.current) return;
		answered.current = true;
		onAnswer([{ interactionId, optionId }])?.catch(() => {
			answered.current = false;
		});
	};

	// biome-ignore lint/correctness/useExhaustiveDependencies: check once per request
	useEffect(() => {
		void api.api.me.apps[":slug"]
			.$get({ param: { slug } })
			.then(async (res) => {
				if (!res.ok) return;
				const a = await res.json();
				setApp(a);
				if (!a.connected) return;
				const tryAnswer = (left: number) => {
					answered.current = true;
					onAnswer([{ interactionId, optionId: "connected" }])?.catch(() => {
						answered.current = false;
						if (left > 0) setTimeout(() => tryAnswer(left - 1), 1000);
					});
				};
				if (!answered.current) tryAnswer(5);
			})
			.catch(() => {});
	}, [interactionId]);

	async function connect() {
		setBusy(true);
		const res = await api.api.me.apps[":slug"].connect
			.$post({ param: { slug }, json: { returnTo: window.location.pathname } })
			.catch(() => undefined);
		const link = res?.ok ? (await res.json()).url : null;
		if (link) window.location.href = link;
		else setBusy(false);
	}

	if (!app || app.connected) return null;
	const name = app.name;
	return (
		<div className="flex items-center gap-3 rounded-lg border bg-card p-3">
			{app.logo && (
				// biome-ignore lint/performance/noImgElement: small remote app logo; white tile keeps dark logos (GitHub) visible
				<img
					src={app.logo}
					className="size-8 shrink-0 rounded-md bg-white p-1"
					alt=""
				/>
			)}
			<p className="min-w-0 flex-1 text-sm">
				Connect {name} so the assistant can continue.
			</p>
			<Button size="sm" disabled={busy} onClick={() => void connect()}>
				Connect
			</Button>
			<Button size="sm" variant="outline" onClick={() => answer("cancel")}>
				Cancel
			</Button>
		</div>
	);
}

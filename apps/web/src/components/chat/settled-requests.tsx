"use client";
// What became of the turn's requests (adapted from Beautiful UI, see THIRD_PARTY_NOTICES.md).
import { cn } from "cn";
import type { Interaction } from "eve/events";
import type { EveMessage } from "eve/react";
import { CheckIcon, XIcon } from "lucide-react";
import { useContext } from "react";
import { Button } from "@/components/ui/button";
import { useManualOpen } from "@/lib/chat-ui";
import { SendMessage } from "./send-context";

const DECIDED = new Set(["accepted", "declined"]);
const NO_LINE = new Set<string>(["approval", "budget"]);

// Every other outcome is no decision.
const LAPSED: Record<string, [label: string, text: string]> = {
	expired: ["Expired", "Nobody answered in time"],
	withdrawn: ["Not answered", "The chat moved on without it"],
	abandoned: ["Not answered", "The chat moved on without it"],
	interrupted: ["Stopped", "The work was stopped first"],
	failed: ["Failed", "The answer didn't go through"],
	invalid: ["Failed", "The answer didn't go through"],
};

export function SettledRequests({ parts }: { parts: EveMessage["parts"] }) {
	const settled = parts.flatMap((p) => {
		const i =
			p.type === "interaction"
				? p
				: p.type === "tool"
					? p.interaction
					: undefined;
		// A decided approval needs no line: the step shows it. "budget" is a prompt only older chats have.
		return i?.status === "settled" &&
			!(NO_LINE.has(i.request.kind) && DECIDED.has(i.outcome ?? ""))
			? [i]
			: [];
	});
	if (!settled.length) return null;
	return (
		<div className="flex flex-col gap-2">
			{settled.map((i) =>
				DECIDED.has(i.outcome ?? "") ? (
					<Decided key={i.interactionId} request={i} />
				) : (
					<Lapsed key={i.interactionId} request={i} />
				),
			)}
		</div>
	);
}

const subject = ({ request }: Interaction) =>
	(request.title ?? request.prompt).replace(/^Approve\s+/i, "");

// An answered question: the card folds to one quiet line.
function Decided({ request: i }: { request: Interaction }) {
	const yes = i.outcome === "accepted";
	const picked = i.request.options?.find((o) => o.id === i.answer?.optionId);
	const said =
		picked?.label ?? i.answer?.text ?? (yes ? "Answered" : "Declined");
	return (
		<p className="flex min-w-0 items-center gap-2 text-[13px] text-muted-foreground">
			<span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-muted">
				{yes ? (
					<CheckIcon className="size-2.5" />
				) : (
					<XIcon className="size-2.5" />
				)}
			</span>
			<span className="truncate">{subject(i)}</span>
			<span className="max-w-1/2 shrink-0 truncate font-medium text-foreground">
				{said}
			</span>
		</p>
	);
}

// Nobody decided: the strip behind the card says what happened, and one button asks again.
function Lapsed({ request: i }: { request: Interaction }) {
	const send = useContext(SendMessage);
	const [asked, setAsked] = useManualOpen(`asked:${i.interactionId}`);
	const [label, text] = LAPSED[i.outcome ?? ""] ?? ["Closed", "No decision"];
	const failed = label === "Failed";
	return (
		<div className="flex max-w-lg flex-col">
			<p
				className={cn(
					"mx-4 -mb-2 flex min-w-0 gap-1.5 rounded-t-lg border px-3 pt-1 pb-3 text-xs",
					failed
						? "border-destructive/30 bg-destructive/10 text-destructive"
						: "border-primary/30 bg-primary/10 text-foreground",
				)}
			>
				<span className="shrink-0 font-medium">{label}</span>
				<span aria-hidden>·</span>
				<span className="truncate">{text}</span>
			</p>
			<div className="relative flex items-center gap-3 rounded-xl border bg-card py-2.5 pr-2.5 pl-3.5">
				<p className="line-clamp-2 min-w-0 flex-1 text-sm break-words">
					{subject(i)}
				</p>
				{send && !asked && (
					<Button
						size="sm"
						variant="outline"
						onClick={() => {
							setAsked(true);
							send(`Try this again, I didn't answer it: ${subject(i)}`);
						}}
					>
						Ask again
					</Button>
				)}
			</div>
		</div>
	);
}

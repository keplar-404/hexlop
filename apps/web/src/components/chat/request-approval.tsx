"use client";

import type { Interaction } from "eve/events";
import { ChevronRightIcon, ShieldCheckIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { AskCard } from "./ask-card";
import type { Answer } from "./open-requests";
import { useToolLook } from "./tool-look";

export function Approval({
	request: { interactionId, request, call },
	onAnswer,
}: {
	request: Interaction;
	onAnswer: Answer;
}) {
	const [sending, setSending] = useState<{ label: string }>();
	const options = request.options ?? [];
	const look = useToolLook(call?.name ?? "", call?.input);
	const asked = (request.title ?? request.prompt)
		.replace(/^Approve\s+/i, "")
		.replace(/\?$/, "");
	const action = look.action ?? asked;
	const yes = (label: string) => /^(approve|allow|yes)/i.test(label);
	const input =
		call?.input != null && JSON.stringify(call.input) !== "{}"
			? JSON.stringify(call.input, null, 2)
			: null;
	const rows = Object.entries((call?.input ?? {}) as object).map(
		([k, v]) => `${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`,
	);
	return (
		<AskCard
			icon={call && look.icon}
			title={action}
			reason={call ? `${look.name} · Allow this action?` : "Allow this action?"}
			busy={
				sending &&
				(yes(sending.label) ? "Allowed, carrying on…" : `${sending.label}…`)
			}
			evidence={
				call && {
					head: look.name,
					rows: rows.slice(0, 3).map((r) => r.slice(0, 60)),
					chip: (
						<>
							<ShieldCheckIcon className="size-3.5 text-primary" />
							Waits for your OK
						</>
					),
				}
			}
			details={
				input && (
					<details className="group border-t bg-muted/40 text-xs">
						<summary className="flex cursor-pointer list-none items-center gap-1.5 px-3.5 py-2 text-muted-foreground select-none hover:text-foreground">
							<ChevronRightIcon className="size-3.5 transition-transform group-open:rotate-90" />
							Details
						</summary>
						<pre className="max-h-48 overflow-auto border-t px-3.5 py-2 font-mono whitespace-pre-wrap break-all">
							{input}
						</pre>
					</details>
				)
			}
		>
			{[...options]
				.sort((a, b) => Number(yes(b.label)) - Number(yes(a.label)))
				.map((o) => (
					<Button
						key={o.id}
						size="sm"
						variant={yes(o.label) ? "default" : "outline"}
						onClick={() => {
							setSending(o);
							onAnswer([{ interactionId, optionId: o.id }])?.catch(() =>
								setSending(undefined),
							);
						}}
					>
						{o.label}
					</Button>
				))}
		</AskCard>
	);
}

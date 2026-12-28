"use client";
import { ChevronDownIcon, PhoneIcon } from "lucide-react";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@/components/ui/collapsible";

const CALL = /^Voice call · (\d+:\d\d)\n\n([\s\S]+)$/;
// A finished call's transcript, as the agent's server puts it into the chat (lib/call/to-chat.ts).
export const callOf = (text: string) => {
	const m = CALL.exec(text);
	return m && { lasted: m[1], words: m[2] };
};

export function CallCard({
	call: { lasted, words },
}: {
	call: { lasted: string; words: string };
}) {
	return (
		<Collapsible className="w-full max-w-md rounded-xl border bg-card text-sm">
			<CollapsibleTrigger className="group flex w-full items-center gap-3 px-3.5 py-2.5 text-left">
				<span className="flex size-8 items-center justify-center rounded-full bg-primary/10 text-primary">
					<PhoneIcon className="size-4" />
				</span>
				<span className="font-medium">Voice call</span>
				<span className="text-muted-foreground tabular-nums">{lasted}</span>
				<ChevronDownIcon className="ml-auto size-4 text-muted-foreground transition-transform group-data-panel-open:rotate-180" />
			</CollapsibleTrigger>
			<CollapsibleContent>
				<p className="max-h-80 overflow-y-auto border-t px-3.5 py-3 leading-6 whitespace-pre-wrap text-muted-foreground">
					{words}
				</p>
			</CollapsibleContent>
		</Collapsible>
	);
}

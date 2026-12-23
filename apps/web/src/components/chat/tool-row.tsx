"use client";

import type { SearchOutput } from "@repo/shared/tools";
import type { EveToolPart } from "eve/react";
import {
	ChevronRightIcon,
	FileTextIcon,
	GlobeIcon,
	ImageIcon,
	LoaderCircleIcon,
	type LucideIcon,
	SearchIcon,
	SquareTerminalIcon,
	WrenchIcon,
} from "lucide-react";
import { CodeBlock, CodeBlockContent } from "@/components/ui/code-block";
import {
	TraceCollapsible,
	TraceCollapsibleContent,
	TraceCollapsibleTrigger,
	TraceIcon,
	TraceLine,
	TraceTitle,
} from "@/components/ui/trace";
import { useManualOpen } from "@/lib/chat-ui";
import { RUNNING } from "./message-time";
import { toolGist } from "./tool-gist";

const ICONS: Record<string, LucideIcon> = {
	web_search: SearchIcon,
	web_fetch: GlobeIcon,
	browser: GlobeIcon,
	computer_browser: GlobeIcon,
	computer_shell: SquareTerminalIcon,
	view_file: FileTextIcon,
	share_file: FileTextIcon,
	media: ImageIcon,
	video: ImageIcon,
};

export function ToolRow({ part }: { part: EveToolPart }) {
	const [manual, setManual] = useManualOpen(`t:${part.callId}`);
	const running = RUNNING.has(part.state);
	const failed = part.state === "failed" || part.state === "rejected";
	const Icon = ICONS[part.name] ?? WrenchIcon;
	const { title, chip } = toolGist(part.label, part.input);
	return (
		<TraceCollapsible
			open={manual ?? false}
			onOpenChange={setManual}
			// The step timeline colors its dot by this.
			data-result={
				part.state === "completed" ? "ok" : failed ? "failed" : undefined
			}
		>
			<TraceCollapsibleTrigger className="group/row [&>[data-slot=trace-icon]]:hidden">
				<TraceLine // A failure shows as the red dot (and the error inside), not a red label.
					status={running ? "running" : undefined}
				>
					{/* Pointing at the row turns its icon into the arrow that opens it. */}
					<TraceIcon className="grid *:[grid-area:1/1] *:transition-[opacity,transform]">
						{running ? (
							<LoaderCircleIcon className="animate-spin" />
						) : (
							<>
								<Icon className="group-hover/row:opacity-0 group-data-panel-open/row:opacity-0" />
								<ChevronRightIcon className="opacity-0 group-hover/row:opacity-100 group-data-panel-open/row:rotate-90 group-data-panel-open/row:opacity-100" />
							</>
						)}
					</TraceIcon>
					<TraceTitle className={chip && "max-w-3/4 shrink-0"}>
						{title}
					</TraceTitle>
					{chip && (
						<span className="min-w-0 truncate rounded-md border bg-muted/50 px-1.5 py-0.5 font-mono text-[11.5px] leading-4">
							{chip}
						</span>
					)}
				</TraceLine>
			</TraceCollapsibleTrigger>
			<TraceCollapsibleContent className="flex flex-col gap-2">
				{part.error && <p className="text-destructive">{part.error.message}</p>}
				<ToolInput part={part} />
				<ToolDetail part={part} />
			</TraceCollapsibleContent>
		</TraceCollapsible>
	);
}

function ToolInput({ part }: { part: EveToolPart }) {
	if (part.state === "streaming" && part.inputText)
		return <Terminal text={part.inputText} />;
	const input = part.input as Record<string, unknown> | undefined;
	if (!input || Object.keys(input).length === 0) return null;
	return <Terminal text={JSON.stringify(input, null, 2)} />;
}

function ToolDetail({ part }: { part: EveToolPart }) {
	const out = part.output;
	if (out === undefined || out === null) return null;
	if (part.name === "web_search") {
		const results = (out as SearchOutput).results ?? [];
		return (
			<ul className="flex flex-col gap-1.5">
				{results.map((r) => (
					<li key={r.url} className="min-w-0">
						<a
							href={r.url}
							target="_blank"
							rel="noreferrer"
							className="font-medium text-foreground underline-offset-2 hover:underline"
						>
							{r.title || r.url}
						</a>
						<p className="truncate text-xs">{r.snippet}</p>
					</li>
				))}
			</ul>
		);
	}
	return (
		<Terminal
			text={typeof out === "string" ? out : JSON.stringify(out, null, 2)}
		/>
	);
}

function Terminal({ text }: { text: string }) {
	return (
		<CodeBlock size="sm">
			<CodeBlockContent wrap className="max-h-64">
				{text || "(no output)"}
			</CodeBlockContent>
		</CodeBlock>
	);
}

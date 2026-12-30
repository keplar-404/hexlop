"use client";

import { filePath, passagePath } from "@repo/shared/paths";
import { MessageSquareIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { useKept } from "@/components/chat/use-kept";
import { Button } from "@/components/ui/button";
import { useChatId } from "@/lib/chat-ui";
import { idOf, type Link as Line, type Node } from "./graph-filter";
import { colorOfKind } from "./graph-kinds";

const SHOWN = 100;
const nameOf = (end: string | Node) =>
	typeof end === "string" ? end : end.name;

// What the graph knows about the dot you clicked. Each line opens the place that says it, in a new tab.
export function NodeCard({
	node,
	links,
	onClose,
}: {
	node: Node;
	links: Line[];
	onClose: () => void;
}) {
	const chatId = useChatId();
	const [, setDraft] = useKept(`draft:${chatId}`, "");
	const file = node.id.startsWith("file:") ? node.id.slice(5) : undefined;
	const mine = links.filter(
		(l) => idOf(l.source) === node.id || idOf(l.target) === node.id,
	);
	// Facts say more than "this file mentions it", so they come first.
	const [facts, mentions] = [false, true].map((plain) =>
		mine.filter((l) => idOf(l.source).startsWith("file:") === plain),
	);
	function ask() {
		setDraft(
			file
				? `Summarize my file "${node.name}" and tell me what matters most in it.`
				: `What do my files say about "${node.name}"? Show the sources.`,
		);
		toast.success("The question is in your chat. Press Enter to ask it.");
	}
	return (
		<aside className="absolute bottom-3 left-3 flex max-h-3/5 w-80 max-w-[calc(100%-1.5rem)] flex-col rounded-xl bg-card/95 p-3 shadow-lg ring-1 ring-border backdrop-blur">
			<div className="flex items-start gap-2">
				<span
					className="mt-1.5 size-2.5 shrink-0 rounded-full"
					style={{ background: colorOfKind(node.kind) }}
				/>
				<div className="min-w-0 flex-1">
					<h2 className="truncate font-medium" title={node.name}>
						{node.name}
					</h2>
					<p className="text-xs text-muted-foreground capitalize">
						{node.kind} · {mine.length} {mine.length === 1 ? "link" : "links"}
					</p>
				</div>
				<Button
					size="icon-sm"
					variant="ghost"
					aria-label="Close"
					onClick={onClose}
				>
					<XIcon />
				</Button>
			</div>
			<div className="flex gap-2 py-2">
				{chatId && (
					<Button size="sm" onClick={ask}>
						<MessageSquareIcon /> Ask your agent
					</Button>
				)}
				{file && (
					<Button
						size="sm"
						variant="outline"
						nativeButton={false}
						render={<Link href={filePath(file)} target="_blank" />}
					>
						Open the file
					</Button>
				)}
			</div>
			<ul className="min-h-0 overflow-y-auto text-sm">
				{[...facts, ...mentions].slice(0, SHOWN).map((l) => (
					<li key={`${idOf(l.source)}|${idOf(l.target)}|${l.label}`}>
						<Link
							href={passagePath(l.fileId, l.n)}
							target="_blank"
							className="block rounded-md px-2 py-1 hover:bg-muted"
						>
							{nameOf(l.source)}{" "}
							<span className="text-muted-foreground">{l.label}</span>{" "}
							{nameOf(l.target)}
						</Link>
					</li>
				))}
			</ul>
		</aside>
	);
}

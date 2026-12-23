"use client";
// A small bar under words picked in a reply (adapted from Beautiful UI, see
// THIRD_PARTY_NOTICES.md). The answer comes as a new message: a reply is never rewritten.
import { Popover } from "@base-ui/react/popover";
import { cn } from "cn";
import { ArrowUpIcon, ChevronRightIcon } from "lucide-react";
import { useContext, useState } from "react";
import { Button } from "@/components/ui/button";
import { FIRST, MORE, quoted } from "./quote-actions";
import { SendMessage } from "./send-context";
import { useSelectedText } from "./use-selected-text";

export function SelectionActions() {
	const [picked, clear] = useSelectedText();
	if (!useContext(SendMessage) || !picked) return null;
	return (
		<Popover.Root open onOpenChange={(open) => !open && clear()}>
			<Popover.Portal>
				<Popover.Positioner
					anchor={picked.range}
					side="bottom"
					sideOffset={8}
					collisionPadding={8}
					className="z-50"
				>
					<Popover.Popup
						initialFocus={false}
						finalFocus={false}
						aria-label="Ask about the selected text"
						className="max-w-[calc(100vw-1rem)] origin-(--transform-origin) animate-in rounded-full border bg-popover p-1 text-popover-foreground shadow-lg outline-none duration-200 fade-in zoom-in-95 motion-reduce:animate-none"
					>
						<Bar key={picked.text} text={picked.text} done={clear} />
					</Popover.Popup>
				</Popover.Positioner>
			</Popover.Portal>
		</Popover.Root>
	);
}

// Parts give way to each other by width: typing hides the buttons, "more" hides the typing.
const part = "flex items-center overflow-hidden transition-[max-width,opacity]";
const slide = "duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]";

function Bar({ text, done }: { text: string; done: () => void }) {
	const send = useContext(SendMessage);
	const [ask, setAsk] = useState("");
	const [more, setMore] = useState(false);
	const typing = !!ask.trim();
	const run = (what: string) => {
		getSelection()?.removeAllRanges();
		done();
		send?.(quoted(what, text));
	};
	const button = (a: { label: string; ask: string }) => (
		<Button
			key={a.label}
			type="button"
			size="sm"
			variant="ghost"
			className="rounded-full px-2.5 text-[13px] font-normal"
			onClick={() => run(a.ask)}
		>
			{a.label}
		</Button>
	);
	return (
		<form
			className="flex items-center"
			onSubmit={(e) => {
				e.preventDefault();
				if (typing) run(ask.trim());
			}}
		>
			<div
				inert={more}
				className={cn(
					part,
					slide,
					more ? "max-w-0 opacity-0" : typing ? "max-w-72" : "max-w-32",
				)}
			>
				<input
					value={ask}
					onChange={(e) => setAsk(e.target.value)}
					maxLength={500}
					aria-label="Ask about this"
					placeholder="Ask about this…"
					className="h-8 w-72 max-w-full bg-transparent px-3 text-base outline-none placeholder:text-muted-foreground md:text-[13px]"
				/>
			</div>
			<div
				inert={typing}
				className={cn(part, slide, typing ? "max-w-0 opacity-0" : "max-w-96")}
			>
				{FIRST.map(button)}
				<div
					inert={!more}
					className={cn(part, slide, more ? "max-w-64" : "max-w-0 opacity-0")}
				>
					{MORE.map(button)}
				</div>
				<Button
					type="button"
					size="icon-sm"
					variant="ghost"
					className="shrink-0 rounded-full"
					aria-label={more ? "Fewer actions" : "More actions"}
					aria-expanded={more}
					onClick={() => setMore(!more)}
				>
					<ChevronRightIcon
						className={cn("transition-transform", slide, more && "rotate-180")}
					/>
				</Button>
			</div>
			{typing && (
				<Button
					type="submit"
					size="icon-sm"
					className="shrink-0 rounded-full"
					aria-label="Ask"
				>
					<ArrowUpIcon />
				</Button>
			)}
		</form>
	);
}

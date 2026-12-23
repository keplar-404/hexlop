"use client";

import { cn } from "cn";
import { ChevronUpIcon } from "lucide-react";
import { StackControls } from "./ask-card";
import { EASE, slot } from "./stack-motion";
import { useStack } from "./use-stack";

export type StackItem = { key: string; label: string; node: React.ReactNode };

const SHOWN = 3;

// Everything a chat waits on (approvals, routine drafts, sign-ins) as one stack of real cards.
// Pointing at the top edge fans the waiting ones up; pressing one flips it to the front.
export function ApprovalStack({ items }: { items: StackItem[] }) {
	const stack = useStack(items.map((i) => i.key));
	const { sorted, front, fanned, setFanned, folded, fold, cards } = stack;
	const n = sorted.length;
	if (!n) return null;

	if (folded)
		return (
			<button
				ref={stack.pill}
				type="button"
				aria-expanded={false}
				onClick={() => fold(false)}
				className="inline-flex h-9 w-max items-center gap-2 self-center overflow-hidden rounded-full border bg-card pr-3.5 pl-2 text-sm font-medium whitespace-nowrap shadow-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
			>
				<span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground tabular-nums">
					{n}
				</span>
				waiting for you
				<ChevronUpIcon className="size-4 text-muted-foreground" />
			</button>
		);
	return (
		<StackControls
			value={{
				count: n,
				notNow: stack.notNow,
				fan: () => setFanned(!fanned),
				fold: () => fold(true),
			}}
		>
			{/* biome-ignore lint/a11y/noStaticElementInteractions: pointing only adds a peek; every card is a button */}
			<div
				className={cn("relative isolate w-full self-center", n > 1 && "pt-4")}
				onPointerMove={(e) => {
					const top = cards.current.get(front)?.getBoundingClientRect().top;
					if (top === undefined || e.pointerType === "touch") return;
					if (e.clientY - top < 12) setFanned(true);
					else if (e.clientY - top > 24) setFanned(false);
				}}
				onPointerLeave={(e) => e.pointerType !== "touch" && setFanned(false)}
				onKeyDown={(e) => {
					if (e.key !== "Escape" || e.defaultPrevented) return;
					e.preventDefault();
					fold(true);
				}}
			>
				{/* In a fixed order: moving a card in the page would cut its motion short. */}
				{items.map((item) => {
					const depth = sorted.indexOf(item.key) - 1;
					if (depth >= SHOWN - 1) return null;
					const behind = depth >= 0;
					return (
						<div
							key={item.key}
							ref={(el) => {
								if (el) cards.current.set(item.key, el);
								return () => void cards.current.delete(item.key);
							}}
							className={cn(
								"origin-bottom overflow-hidden rounded-xl border bg-card shadow-md starting:opacity-0 motion-reduce:transition-none",
								behind ? "absolute inset-x-0 top-4 bottom-0" : "relative",
							)}
							style={{
								zIndex: -1 - depth,
								transform: behind ? slot(depth, fanned) : undefined,
								transition: `transform ${fanned ? 220 : 180}ms ${EASE}, opacity 180ms`,
							}}
						>
							<div inert={behind}>{item.node}</div>
							{behind && (
								<button
									type="button"
									aria-label={`Bring forward: ${item.label}`}
									onFocus={(e) =>
										e.target.matches(":focus-visible") && setFanned(true)
									}
									onClick={(e) => stack.flip(item.key, depth, e.detail === 0)}
									className="absolute inset-0 rounded-xl outline-none transition-colors hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
								/>
							)}
						</div>
					);
				})}
			</div>
		</StackControls>
	);
}

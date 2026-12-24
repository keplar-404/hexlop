"use client";

import { ChevronDownIcon } from "lucide-react";
import { createContext, useContext } from "react";
import { Button } from "@/components/ui/button";

// What the stack offers the card in front: its place in line, and the ways out of it.
export const StackControls = createContext<{
	count: number;
	notNow: () => void;
	fan: () => void;
	fold: () => void;
} | null>(null);

export type Evidence = {
	head: string;
	rows: readonly string[];
	chip: React.ReactNode;
};

// One thing the agent asks for: what, why, the buttons, and on the right what made it ask.
// The stack draws the surface around it.
export function AskCard({
	icon,
	title,
	reason,
	busy,
	evidence,
	details,
	children,
}: {
	// The tool or app that asks.
	icon?: React.ReactNode;
	title: string;
	reason?: React.ReactNode;
	// Said while the answer is on its way, instead of the buttons.
	busy?: string;
	evidence?: Evidence;
	details?: React.ReactNode;
	children: React.ReactNode;
}) {
	const stack = useContext(StackControls);
	return (
		<section aria-label={title} className="@container">
			<div className="flex min-h-33 gap-3">
				<div className="flex min-w-0 flex-1 flex-col gap-3 py-3 pl-3.5 @max-md:pr-3.5">
					<div className="flex min-w-0 flex-col gap-1">
						<h3 className="flex min-w-0 items-center gap-2 text-sm font-medium [&_svg]:size-4 [&_svg]:shrink-0">
							{icon}
							<span className="truncate">{title}</span>
						</h3>
						{reason && (
							<div className="line-clamp-3 text-[13px] leading-relaxed break-words text-muted-foreground">
								{reason}
							</div>
						)}
					</div>
					<div
						className="mt-auto flex min-h-7 flex-wrap items-center gap-1"
						aria-live="polite"
					>
						{busy ? (
							<span className="flex items-center gap-2 text-[13px] font-medium">
								<span className="size-1.5 animate-pulse rounded-full bg-primary" />
								<span className="shimmer">{busy}</span>
							</span>
						) : (
							<>
								{children}
								{stack && stack.count > 1 && (
									<Button size="sm" variant="ghost" onClick={stack.notNow}>
										Not now
									</Button>
								)}
								{stack && (
									<Button
										size="icon-sm"
										variant="ghost"
										aria-label="Fold"
										onClick={stack.fold}
									>
										<ChevronDownIcon />
									</Button>
								)}
								{/* A finger can't point at the top edge, so there it is a button. */}
								{stack && stack.count > 1 && (
									<button
										type="button"
										onClick={stack.fan}
										className="ml-auto rounded-md px-1.5 py-1 text-xs whitespace-nowrap text-muted-foreground tabular-nums pointer-fine:pointer-events-none"
									>
										1 of {stack.count}
									</button>
								)}
							</>
						)}
					</div>
				</div>
				{evidence && <EvidencePanel {...evidence} />}
			</div>
			{details}
		</section>
	);
}

// It carries on past the card's right edge: a peek, not the whole thing.
function EvidencePanel({ head, rows, chip }: Evidence) {
	return (
		<div
			aria-hidden
			className="flex w-52 shrink-0 flex-col justify-between gap-3 overflow-hidden bg-muted/40 py-3 pl-3.5 @max-md:hidden"
		>
			<div className="-mr-3 overflow-hidden rounded-lg border bg-card py-2 pl-2.5 text-[11.5px] leading-4 shadow-sm">
				<p className="truncate pr-5 font-medium">{head}</p>
				<div className="mt-1 flex flex-col gap-0.5 whitespace-nowrap text-muted-foreground">
					{rows.map((r) => (
						<span key={r}>{r}</span>
					))}
				</div>
			</div>
			<span className="flex items-center gap-1.5 truncate text-[11.5px] leading-4 font-medium">
				{chip}
			</span>
		</div>
	);
}

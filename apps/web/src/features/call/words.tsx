"use client";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import type { CallLine } from "./store";

// What was said so far, newest at the bottom.
export function CallWords({ lines }: { lines: CallLine[] }) {
	const end = useRef<HTMLDivElement>(null);
	// biome-ignore lint/correctness/useExhaustiveDependencies: scrolls when a line comes
	useEffect(() => {
		end.current?.scrollIntoView({ block: "nearest" });
	}, [lines.length]);
	return (
		<div
			role="log"
			aria-label="Transcript"
			className="h-44 space-y-2 overflow-y-auto rounded-lg border bg-background/50 p-3 text-sm"
		>
			{!lines.length && (
				<p className="text-muted-foreground">
					What you both say shows up here.
				</p>
			)}
			{lines.map((l) => (
				<p
					key={l.at}
					className={cn(
						"w-fit max-w-[85%] rounded-lg px-2.5 py-1.5 break-words",
						l.who === "them" ? "ml-auto bg-muted" : "bg-primary/10",
					)}
				>
					{l.text}
				</p>
			))}
			<div ref={end} />
		</div>
	);
}

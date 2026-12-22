"use client";

import { cn } from "cn";

export type Status = "all" | "connected";
const STATUSES: { id: Status; label: string }[] = [
	{ id: "all", label: "All" },
	{ id: "connected", label: "Connected" },
];

// All apps or only connected ones, with the connected count.
export function AppFilter({
	value,
	onChange,
	connected,
}: {
	value: Status;
	onChange: (s: Status) => void;
	connected?: number;
}) {
	return (
		<div
			role="radiogroup"
			aria-label="Show"
			className="flex h-9 items-center gap-0.5 rounded-lg border bg-muted/40 p-0.5"
		>
			{STATUSES.map((s) => (
				// biome-ignore lint/a11y/useSemanticElements: a segmented control
				<button
					key={s.id}
					type="button"
					role="radio"
					aria-checked={value === s.id}
					onClick={() => onChange(s.id)}
					className={cn(
						"h-full rounded-md px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground",
						value === s.id &&
							"bg-background text-foreground shadow-xs ring-1 ring-border",
					)}
				>
					{s.label}
					{s.id === "connected" && connected !== undefined && (
						<span className="ml-1.5 rounded-full bg-primary/15 px-1.5 text-[10px] text-primary tabular-nums">
							{connected}
						</span>
					)}
				</button>
			))}
		</div>
	);
}

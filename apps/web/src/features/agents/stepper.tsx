"use client";

import { cn } from "@/lib/utils";

// [1 Look] ── [2 Details]; the line fills as you move on.
export function Stepper({
	step,
	onStep,
}: {
	step: 1 | 2;
	onStep: (s: 1 | 2) => void;
}) {
	const dot = (n: 1 | 2, label: string) => (
		<button
			type="button"
			onClick={() => onStep(n)}
			aria-current={step === n ? "step" : undefined}
			className="flex flex-col items-center gap-1.5"
		>
			<span
				className={cn(
					"grid size-7 place-items-center rounded-full font-medium text-sm tabular-nums transition-colors",
					step >= n
						? "bg-primary text-primary-foreground"
						: "bg-muted text-muted-foreground",
				)}
			>
				{n}
			</span>
			<span
				className={cn(
					"text-xs",
					step === n ? "text-foreground" : "text-muted-foreground",
				)}
			>
				{label}
			</span>
		</button>
	);
	return (
		<nav
			aria-label="Steps"
			className="mx-auto flex w-full max-w-64 items-start"
		>
			{dot(1, "Look")}
			<div className="relative mx-2 mt-3.5 h-0.5 flex-1 overflow-hidden rounded-full bg-muted">
				<div
					className="absolute inset-y-0 left-0 bg-primary transition-[width] duration-300"
					style={{ width: step === 1 ? "50%" : "100%" }}
				/>
			</div>
			{dot(2, "Details")}
		</nav>
	);
}

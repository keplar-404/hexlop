"use client";

import { DialogDescription } from "@/components/ui/dialog";

export function SectionHead({
	title,
	children,
	action,
}: {
	title: React.ReactNode;
	children: React.ReactNode;
	action?: React.ReactNode;
}) {
	return (
		<div className="mb-5 flex items-start justify-between gap-4 pr-6">
			<div className="flex flex-col gap-1">
				<h3 className="flex items-center gap-2 font-heading text-lg font-semibold">
					{title}
				</h3>
				<DialogDescription>{children}</DialogDescription>
			</div>
			{action}
		</div>
	);
}

export function Rows({ children }: { children: React.ReactNode }) {
	return (
		<div className="divide-y rounded-xl border bg-card text-card-foreground">
			{children}
		</div>
	);
}
export function Row({
	label,
	hint,
	children,
}: {
	label: string;
	hint?: string;
	children: React.ReactNode;
}) {
	return (
		<div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3.5">
			<div className="flex min-w-0 flex-col gap-0.5">
				<span className="text-sm font-medium">{label}</span>
				{hint && <span className="text-xs text-muted-foreground">{hint}</span>}
			</div>
			{children}
		</div>
	);
}

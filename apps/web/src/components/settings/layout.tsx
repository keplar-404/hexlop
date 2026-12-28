"use client";

import { cn } from "cn";
import { LoaderCircleIcon, SearchIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import { DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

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
		<div className="mb-5 flex flex-col gap-1">
			<div className="flex min-h-8 items-center justify-between gap-4">
				<h3 className="flex items-center gap-2 font-heading text-lg font-semibold">
					{title}
				</h3>
				{action}
			</div>
			<DialogDescription className="max-w-prose">{children}</DialogDescription>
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
			<div className="flex min-w-0 flex-1 basis-56 flex-col gap-0.5">
				<span className="text-sm font-medium">{label}</span>
				{hint && <span className="text-xs text-muted-foreground">{hint}</span>}
			</div>
			{children}
		</div>
	);
}

// A search field with its icon, as used above settings lists.
export function SearchBox({
	value,
	onChange,
	placeholder,
	label,
	className = "relative mb-3",
}: {
	value: string;
	onChange: (value: string) => void;
	placeholder: string;
	label: string;
	className?: string;
}) {
	return (
		<div className={className}>
			<SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
			<Input
				value={value}
				onChange={(e) => onChange(e.target.value)}
				placeholder={placeholder}
				aria-label={label}
				className="h-9 pl-8"
			/>
		</div>
	);
}

// A row's status line: green with a dot when on.
// Green with a dot when on; red with a dot when bad (a refused key).
export function StatusText({
	on,
	bad,
	children,
}: {
	on: boolean;
	bad?: boolean;
	children: React.ReactNode;
}) {
	return (
		<span
			className={cn(
				"flex items-center gap-1.5 text-xs",
				bad
					? "text-destructive"
					: on
						? "text-emerald-600 dark:text-emerald-400"
						: "text-muted-foreground",
			)}
		>
			{(on || bad) && <span className="size-1.5 rounded-full bg-current" />}
			{children}
		</span>
	);
}

// A list's placeholder rows: still loading, or nothing to show.
export function Loading({ children }: { children: React.ReactNode }) {
	return (
		<p className="px-4 py-3.5 text-sm text-muted-foreground shimmer">
			{children}
		</p>
	);
}
export function Empty({ children }: { children: React.ReactNode }) {
	return (
		<p className="px-4 py-6 text-center text-sm text-muted-foreground">
			{children}
		</p>
	);
}

// End-of-list spinner: loads the next page once seen. Key it by the cursor.
export function LoadMore({ onLoad }: { onLoad: () => void }) {
	const ref = useRef<HTMLDivElement>(null);
	// biome-ignore lint/correctness/useExhaustiveDependencies: runs once per page (keyed)
	useEffect(() => {
		const io = new IntersectionObserver(([e]) => {
			if (!e?.isIntersecting) return;
			io.disconnect();
			onLoad();
		});
		if (ref.current) io.observe(ref.current);
		return () => io.disconnect();
	}, []);
	return (
		<div ref={ref} className="flex justify-center py-3">
			<LoaderCircleIcon className="size-4 animate-spin text-muted-foreground" />
		</div>
	);
}

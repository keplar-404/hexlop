"use client";

import { SearchIcon } from "lucide-react";
import { useState } from "react";
import { connectApp } from "@/lib/connect-app";
import { cn } from "@/lib/utils";
import type { Row } from "./prompt-sources";

// A section title in the @ menu.
export function Heading({ children }: { children: React.ReactNode }) {
	return (
		<p className="px-2 pt-1 pb-1.5 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
			{children}
		</p>
	);
}

// An app row's end: "Connected", or a Connect link that goes to the app's sign-in.
export function AppConnect({ app }: { app: NonNullable<Row["app"]> }) {
	const [connecting, setConnecting] = useState(false);
	async function connect() {
		setConnecting(true);
		if (!(await connectApp(app.slug))) setConnecting(false);
	}
	return app.connected ? (
		<span className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
			<span className="size-1.5 rounded-full bg-current" />
			Connected
		</span>
	) : (
		// biome-ignore lint/a11y/useSemanticElements: a <button> can't sit inside the row's <button>
		<span
			role="button"
			tabIndex={-1}
			onClick={(e) => {
				e.stopPropagation();
				void connect();
			}}
			onKeyDown={() => {}}
			className={cn(
				"shrink-0 text-xs font-medium text-primary hover:underline",
				connecting && "opacity-50",
			)}
		>
			{connecting ? "Connecting…" : "Connect"}
		</span>
	);
}

// The @ menu's app search box. Its keys go to the menu like the prompt's.
export function AppSearch({
	value,
	onChange,
	onKeyDown,
	autoFocus,
}: {
	value: string;
	onChange: (v: string) => void;
	onKeyDown: (e: React.KeyboardEvent) => boolean;
	autoFocus: boolean;
}) {
	return (
		<label className="relative mx-1 mb-1 flex items-center">
			<SearchIcon className="pointer-events-none absolute left-2 size-3.5 text-muted-foreground" />
			<input
				value={value}
				onChange={(e) => onChange(e.target.value)}
				onKeyDown={(e) => {
					if (onKeyDown(e)) e.preventDefault();
				}}
				onMouseDown={(e) => e.stopPropagation()}
				// biome-ignore lint/a11y/noAutofocus: the menu was just opened for this
				autoFocus={autoFocus}
				placeholder="Search 1,800+ apps"
				aria-label="Search apps"
				className="h-8 w-full rounded-md border bg-transparent pr-2 pl-7 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
			/>
		</label>
	);
}

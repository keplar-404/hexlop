"use client";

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

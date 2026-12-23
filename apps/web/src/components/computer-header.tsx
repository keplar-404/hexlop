"use client";

import {
	MaximizeIcon,
	MousePointerClickIcon,
	PowerIcon,
	XIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

// The computer card's header: live dot, state, uptime, and take control / power / full view.
export function ComputerHeader({
	url,
	desktop,
	startedAt,
	paused,
	error,
	control,
	setControl,
	turnOn,
	pause,
	expanded,
	setExpanded,
}: {
	url?: string;
	desktop?: string;
	startedAt?: string;
	paused: boolean;
	error: string;
	control: boolean;
	setControl: (f: (c: boolean) => boolean) => void;
	turnOn: () => void;
	pause: () => Promise<void>;
	expanded: boolean;
	setExpanded: (f: (e: boolean) => boolean) => void;
}) {
	const uptime = useUptime(url ? startedAt : undefined);
	return (
		<div className="@container flex h-11 shrink-0 items-center gap-2 px-3 text-xs">
			<span
				className={`size-2 shrink-0 rounded-full ${url ? "bg-emerald-500 shadow-[0_0_8px] shadow-emerald-500/60" : "bg-muted-foreground"}`}
				aria-hidden
			/>
			<span className="truncate font-semibold text-sm">Cloud Computer</span>
			<span className="shrink-0 text-muted-foreground">
				{url ? "Live" : paused || error ? "Off" : "Starting"}
				{desktop === "agent" && (
					<span className="@max-md:hidden"> · agent's desktop</span>
				)}
			</span>
			<span className="ml-auto font-mono text-muted-foreground tabular-nums">
				{uptime}
			</span>
			<div className="-mr-1 flex [&>button]:size-6">
				<Button
					size="icon-sm"
					variant={control ? "default" : "ghost"}
					disabled={!url}
					aria-pressed={control}
					aria-label={control ? "Give control back" : "Take control"}
					title={control ? "Give control back" : "Take control"}
					onClick={() => setControl((c) => !c)}
				>
					<MousePointerClickIcon />
				</Button>
				<Button
					size="icon-sm"
					variant="ghost"
					aria-label={paused ? "Turn on" : "Turn off"}
					title={paused ? "Turn on" : "Turn off"}
					onClick={paused ? turnOn : () => void pause()}
				>
					<PowerIcon />
				</Button>
				<Button
					size="icon-sm"
					variant="ghost"
					aria-label={expanded ? "Close full view" : "Open full view"}
					title={expanded ? "Close full view" : "Open full view"}
					onClick={() => setExpanded((e) => !e)}
				>
					{expanded ? <XIcon /> : <MaximizeIcon />}
				</Button>
			</div>
		</div>
	);
}

// shortcut: wraps after 24 h, add days if computers run that long.
function useUptime(startedAt: string | undefined) {
	const [now, setNow] = useState(Date.now);
	useEffect(() => {
		const id = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(id);
	}, []);
	if (!startedAt) return "";
	return new Date(Math.max(0, now - Date.parse(startedAt)))
		.toISOString()
		.slice(11, 19);
}

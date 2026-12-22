"use client";

import { Button } from "@/components/ui/button";
import type { App } from "./app-details";
import { StatusText } from "./layout";

// One app: logo, name and status (opens its details), and Connect or Disconnect.
export function AppRow({
	app,
	busy,
	onOpen,
	onConnect,
	onDisconnect,
}: {
	app: App;
	busy: boolean;
	onOpen: () => void;
	onConnect: () => void;
	onDisconnect: () => void;
}) {
	return (
		<div className="flex items-center gap-3 px-4 py-2.5">
			<button
				type="button"
				onClick={onOpen}
				aria-label={`${app.name} details`}
				className="flex min-w-0 flex-1 items-center gap-3 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
			>
				<span className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-background">
					{/* biome-ignore lint/performance/noImgElement: tiny remote logo */}
					<img src={app.logo} alt="" loading="lazy" className="size-5" />
				</span>
				<div className="flex min-w-0 flex-1 flex-col">
					<span className="truncate text-sm font-medium">{app.name}</span>
					<StatusText on={app.connected}>
						{app.connected ? "Connected" : "Not connected"}
					</StatusText>
				</div>
			</button>
			{app.connected ? (
				<Button
					variant="ghost"
					size="sm"
					className="text-muted-foreground hover:text-destructive"
					disabled={busy}
					onClick={onDisconnect}
				>
					Disconnect
				</Button>
			) : (
				<Button variant="outline" size="sm" disabled={busy} onClick={onConnect}>
					Connect
				</Button>
			)}
		</div>
	);
}

"use client";

import { LoaderCircleIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { openSettings } from "@/features/credits/usage";

// What the screen area says when there is no live view.
export function ScreenNote({
	noScreen,
	pick,
	paused,
	url,
	error,
	turnOn,
}: {
	noScreen: boolean;
	pick?: string;
	paused: boolean;
	url?: string;
	error: string;
	turnOn: () => void;
}) {
	return noScreen ? (
		<div className="flex h-full flex-col items-center justify-center p-6 text-center text-sm text-muted-foreground">
			{pick} hasn't used the computer in this chat yet. Its screen shows here
			once it does.
		</div>
	) : paused ? (
		<div className="flex h-full flex-col items-center justify-center p-6 text-center text-sm text-muted-foreground">
			Your computer is off. Nothing is billed; files are kept.
		</div>
	) : url ? null : error ? (
		<div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-sm">
			<p className="max-w-xs">{error}</p>
			<div className="flex gap-2">
				{error.includes("credits") && (
					<Button size="sm" onClick={() => openSettings("plan")}>
						See plans
					</Button>
				)}
				{/* After a top-up the stale error must not trap the user. */}
				<Button size="sm" variant="outline" onClick={turnOn}>
					Try again
				</Button>
			</div>
		</div>
	) : (
		<div
			role="status"
			className="flex h-full items-center justify-center gap-2 text-sm text-muted-foreground"
		>
			<LoaderCircleIcon className="size-4 animate-spin" aria-hidden />
			Starting your computer…
		</div>
	);
}

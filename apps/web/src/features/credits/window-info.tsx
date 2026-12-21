"use client";
import { InfoIcon } from "lucide-react";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";

const at = (d: Date) =>
	d.toLocaleString(undefined, {
		weekday: "short",
		month: "short",
		day: "numeric",
		hour: "numeric",
		minute: "2-digit",
	});

// ⓘ next to the usage meters: what "this month" and "last 24 hours" cover, in the user's own clock.
export function UsageWindowInfo({ periodEnd }: { periodEnd: string }) {
	const now = new Date();
	const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
	return (
		<Popover>
			<PopoverTrigger
				aria-label="How usage is counted"
				className="inline-flex size-4 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
			>
				<InfoIcon className="size-3.5" />
			</PopoverTrigger>
			<PopoverContent className="w-72 text-xs">
				<p className="font-medium">How usage is counted</p>
				<p className="mt-2 text-muted-foreground">
					<b className="text-foreground">Last 24 hours</b> is a rolling window:
					from {at(new Date(now.getTime() - 86_400_000))} until now. It moves
					with the clock and never resets at midnight.
				</p>
				<p className="mt-2 text-muted-foreground">
					<b className="text-foreground">This month</b> is your current billing
					period. Plan credits refill on {at(new Date(periodEnd))}.
				</p>
				<p className="mt-2 text-muted-foreground">Times are in {zone}.</p>
			</PopoverContent>
		</Popover>
	);
}

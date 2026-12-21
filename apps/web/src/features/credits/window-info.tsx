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

// ⓘ next to the usage meters: what the numbers and the two bar colors mean, in plain words.
export function UsageWindowInfo({ periodEnd }: { periodEnd: string }) {
	return (
		<Popover>
			<PopoverTrigger
				aria-label="What these numbers mean"
				className="inline-flex size-4 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
			>
				<InfoIcon className="size-3.5" />
			</PopoverTrigger>
			<PopoverContent className="w-72 text-xs">
				<p className="font-medium">What these numbers mean</p>
				<p className="mt-2 text-muted-foreground">
					The numbers next to Chat, Computer and Media are the credits you've
					used on each this month.
				</p>
				<p className="mt-2 text-muted-foreground">
					<b className="text-foreground">Orange</b> bars: used this month. Your
					month restarts on {at(new Date(periodEnd))}, when your credits refill.
				</p>
				<p className="mt-2 text-muted-foreground">
					<b className="text-foreground">White</b> bars: used in the last 24
					hours, counted back from right now.
				</p>
			</PopoverContent>
		</Popover>
	);
}

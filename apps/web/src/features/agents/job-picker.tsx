"use client";

import { BotAvatar } from "@/components/bot-avatar";
import { Button } from "@/components/ui/button";
import { JOBS, type Job } from "./job-list";

// Fills the Hire form with a ready-made job; everything can still be changed.
export function JobPicker({
	picked,
	onPick,
}: {
	picked?: Job;
	onPick: (job: Job | undefined) => void;
}) {
	return (
		<fieldset className="flex flex-wrap gap-2">
			<legend className="mb-2 text-sm text-muted-foreground">
				Start from a job, or make your own
			</legend>
			{JOBS.map((j) => (
				<Button
					key={j.title}
					type="button"
					size="sm"
					variant={picked === j ? "secondary" : "outline"}
					aria-pressed={picked === j}
					onClick={() => onPick(picked === j ? undefined : j)}
				>
					<BotAvatar chatId={j.title} avatar={j.avatar} size={18} />
					{j.title}
				</Button>
			))}
		</fieldset>
	);
}

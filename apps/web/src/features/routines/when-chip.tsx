"use client";

import { REPEATS } from "@repo/shared/repeats";
import { CalendarClockIcon, ZapIcon } from "lucide-react";
import { ChipMenu } from "./sentence";
import type { Repeat } from "./timing";

export type When = Repeat | "event";

const WORDS: Record<Repeat, string> = {
	once: "once",
	daily: "every day",
	weekdays: "every weekday",
	weekly: "every week",
	monthly: "every month",
};

// The first part of the sentence: on a schedule, or on an app event (trigger module).
export function WhenChip({
	value,
	onChange,
	events,
}: {
	value: When;
	onChange: (when: When) => void;
	// Whether an event can be picked: a saved routine stays on its kind.
	events?: boolean;
}) {
	return (
		<ChipMenu
			label="When it runs"
			value={value}
			onChange={(v) => onChange(v as When)}
			options={[
				...REPEATS.map((r) => ({
					value: r,
					label: WORDS[r],
					icon: <CalendarClockIcon />,
				})),
				...(events
					? [
							{
								value: "event",
								label: "when an app event happens",
								icon: <ZapIcon />,
							},
						]
					: []),
			]}
		/>
	);
}

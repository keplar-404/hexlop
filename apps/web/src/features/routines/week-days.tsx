"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { chip } from "./sentence";
import { dayName } from "./timing";

// The days of a weekly routine; none picked means the weekday of its first day.
export function WeekDays({ start, first }: { start: number[]; first: number }) {
	const [picked, setPicked] = useState(start);
	const days = picked.length ? picked : [first];
	return (
		<fieldset className="inline-flex flex-wrap items-center gap-1">
			<legend className="sr-only">Days of the week</legend>
			{[1, 2, 3, 4, 5, 6, 0].map((day) => {
				const on = days.includes(day);
				return (
					<button
						key={day}
						type="button"
						aria-pressed={on}
						aria-label={dayName(day, "long")}
						className={cn(chip(on), !on && "text-muted-foreground")}
						onClick={() =>
							setPicked(on ? days.filter((d) => d !== day) : [...days, day])
						}
					>
						{dayName(day, "short")}
					</button>
				);
			})}
			<input type="hidden" name="days" value={days.join(",")} />
		</fieldset>
	);
}

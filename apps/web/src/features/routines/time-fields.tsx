"use client";

import { useState } from "react";
import { FieldDescription } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { MoreTimes } from "./more-times";
import { chip, Sentence } from "./sentence";
import { type Repeat, timezone } from "./timing";
import { WeekDays } from "./week-days";

// "Run it [every week] on [Tue] [Fri] at [09:00] from [Dec 25]": the day it starts on is also the day
// of the month it keeps, and its weekday until others are picked. `timingOf` reads the fields.
export function TimeFields({
	when,
	repeat,
	startAt,
	days = [],
	times = [],
}: {
	when: React.ReactNode;
	repeat: Repeat;
	startAt: string;
	days?: number[];
	times?: string[];
}) {
	const [first, firstTime] = startAt.split("T");
	const [date, setDate] = useState(first);
	const [time, setTime] = useState(firstTime);
	const day = date ? new Date(`${date}T12:00`) : undefined;
	return (
		<div className="flex flex-col gap-2">
			<Sentence>
				<span>Run it</span>
				{when}
				{repeat === "weekly" && day && (
					<>
						<span>on</span>
						<WeekDays start={days} first={day.getDay()} />
					</>
				)}
				{repeat === "monthly" && day && <span>on day {day.getDate()}</span>}
				<span>at</span>
				<input
					type="time"
					required
					aria-label="Time"
					value={time}
					onChange={(e) => setTime(e.target.value)}
					className={cn(chip(), "dark:scheme-dark")}
				/>
				{repeat !== "once" && <MoreTimes start={times} />}
				<span>{repeat === "once" ? "on" : "from"}</span>
				<input
					type="date"
					required
					aria-label={repeat === "once" ? "Date" : "First day"}
					value={date}
					onChange={(e) => setDate(e.target.value)}
					className={cn(chip(), "dark:scheme-dark")}
				/>
			</Sentence>
			<input type="hidden" name="startAt" value={`${date}T${time}`} />
			<FieldDescription>Your time zone: {timezone()}</FieldDescription>
		</div>
	);
}

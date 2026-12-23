"use client";

import { useState } from "react";
import { FieldDescription } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { chip, Sentence } from "./sentence";
import { type Repeat, timezone } from "./timing";

// "Run it [every week] on [Fri, Dec 25] at [09:00]": the day it starts on is also the weekday or
// the day of the month it keeps. The form reads both as one `startAt`.
export function TimeFields({
	when,
	repeat,
	startAt,
}: {
	when: React.ReactNode;
	repeat: Repeat;
	startAt: string;
}) {
	const [first, firstTime] = startAt.split("T");
	const [date, setDate] = useState(first);
	const [time, setTime] = useState(firstTime);
	const day = date ? new Date(`${date}T12:00`) : undefined;
	const weekday = day?.toLocaleDateString(undefined, { weekday: "long" });
	return (
		<div className="flex flex-col gap-2">
			<Sentence>
				<span>Run it</span>
				{when}
				{repeat === "weekly" && weekday && <span>on {weekday}</span>}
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

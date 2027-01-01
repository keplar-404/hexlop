"use client";

import { MAX_MORE_TIMES } from "@repo/shared/repeats";
import { PlusIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { chip } from "./sentence";

// The other times of the day it runs: "at [09:00] and [13:00] x  + time".
export function MoreTimes({ start }: { start: string[] }) {
	const [times, setTimes] = useState(() =>
		start.map((time, id) => ({ id, time })),
	);
	const full = times.length >= MAX_MORE_TIMES;
	return (
		<>
			{times.map((t) => (
				<span key={t.id} className="inline-flex items-center gap-1">
					<span>and</span>
					<input
						type="time"
						required
						aria-label="Another time"
						value={t.time}
						onChange={(e) =>
							setTimes((all) =>
								all.map((x) =>
									x.id === t.id ? { ...x, time: e.target.value } : x,
								),
							)
						}
						className={cn(chip(), "dark:scheme-dark")}
					/>
					<button
						type="button"
						aria-label={`Remove ${t.time}`}
						className="hover:text-foreground"
						onClick={() => setTimes((all) => all.filter((x) => x.id !== t.id))}
					>
						<XIcon className="size-3.5" />
					</button>
				</span>
			))}
			{!full && (
				<button
					type="button"
					className={chip(false)}
					onClick={() =>
						setTimes((all) => [
							...all,
							{ id: Math.max(-1, ...all.map((x) => x.id)) + 1, time: "13:00" },
						])
					}
				>
					<PlusIcon className="size-3.5" />
					time
				</button>
			)}
			<input
				type="hidden"
				name="times"
				value={times.map((t) => t.time).join(",")}
			/>
		</>
	);
}

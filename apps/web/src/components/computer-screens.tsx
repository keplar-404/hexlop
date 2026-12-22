"use client";

import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { ScrollEdges } from "@/components/ui/scroll-edges";

// Group chat: one button per member screen (Admin first), in one sideways row.
export function ScreenPicker({
	names,
	pick,
	setPick,
}: {
	names: string[];
	pick?: string;
	setPick: (n: string | undefined) => void;
}) {
	const screenRow = useRef<HTMLFieldSetElement>(null);
	return (
		<div className="relative min-w-0 shrink-0">
			<ScrollEdges target={screenRow} fade="from-background" />
			<fieldset
				ref={screenRow}
				className="m-0 flex min-w-0 gap-1 overflow-x-auto border-0 p-0 [scrollbar-width:none]"
				aria-label="Screens"
				onWheel={(ev) => {
					if (Math.abs(ev.deltaY) > Math.abs(ev.deltaX))
						ev.currentTarget.scrollLeft += ev.deltaY;
				}}
			>
				{[undefined, ...names].map((n) => (
					<Button
						key={n ?? ""}
						size="sm"
						variant={pick === n ? "secondary" : "ghost"}
						aria-pressed={pick === n}
						onClick={() => setPick(n)}
					>
						{n ?? "Admin"}
					</Button>
				))}
			</fieldset>
		</div>
	);
}

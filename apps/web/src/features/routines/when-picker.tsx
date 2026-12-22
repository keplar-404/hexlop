"use client";

import { ClockIcon, ZapIcon } from "lucide-react";
import { Field, FieldLabel } from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

// A new routine runs on a schedule or on an app event (trigger module).
export function WhenPicker({
	onEvent,
	onChange,
}: {
	onEvent: boolean;
	onChange: (onEvent: boolean) => void;
}) {
	return (
		<Field>
			<FieldLabel>When should it run?</FieldLabel>
			<ToggleGroup
				variant="outline"
				size="sm"
				className="grid w-full grid-cols-1 sm:grid-cols-2"
				value={[onEvent ? "event" : "time"]}
				onValueChange={(v: string[]) => v[0] && onChange(v[0] === "event")}
			>
				<ToggleGroupItem value="time">
					<ClockIcon />
					On a schedule
				</ToggleGroupItem>
				<ToggleGroupItem value="event">
					<ZapIcon />
					When an app event happens
				</ToggleGroupItem>
			</ToggleGroup>
		</Field>
	);
}

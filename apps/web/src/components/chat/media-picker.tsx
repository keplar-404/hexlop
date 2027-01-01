"use client";

import { ChevronDownIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Picker } from "./model-picker";
import type { Row } from "./picker-row";

// A vision, image, video or music model picker: an icon for its kind and the picked model's name.
export function MediaPicker({
	kind,
	rows,
	value,
	onChange,
	icon,
	wide,
}: {
	kind: string;
	rows: Row[];
	value: string;
	onChange: (v: string) => void;
	icon: React.ReactNode;
	wide?: boolean;
}) {
	const row = rows.find((r) => r.id === value);
	const name = row?.name ?? value.split("/").pop() ?? "";
	return (
		<Picker
			rows={rows}
			value={value}
			onChange={onChange}
			label={`${kind} model: ${name}`}
			search={`Search ${kind.toLowerCase()} models`}
			trigger={
				<>
					{icon}
					<span
						className={cn(
							"hidden w-16 truncate text-left",
							wide ? "@[34rem]:inline-block" : "@[30rem]:inline-block",
						)}
					>
						{name}
					</span>
					<ChevronDownIcon className="hidden @[30rem]:block" />
				</>
			}
		/>
	);
}

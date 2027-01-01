"use client";

import { Button } from "@/components/ui/button";
import { DEFAULTS, type Settings } from "./graph-filter";
import { GraphGroups } from "./graph-groups";

const SWITCHES = {
	Filters: [["orphans", "Dots without links"]],
	Groups: [],
	Display: [["arrows", "Arrows"]],
	Forces: [],
} as const;
const SLIDERS = {
	Filters: [],
	Groups: [],
	Display: [
		["textFade", "Fewer names", 0, 15, 0.5],
		["nodeSize", "Dot size", 0.4, 3, 0.1],
		["linkWidth", "Line width", 0.3, 4, 0.1],
	],
	Forces: [
		["center", "Center force", 0, 0.5, 0.01],
		["repel", "Repel force", 0, 500, 10],
		["linkForce", "Link force", 0, 1, 0.05],
		["linkDistance", "Link distance", 10, 250, 5],
	],
} as const;

export function GraphSettings({
	value,
	onChange,
	onPlay,
}: {
	value: Settings;
	onChange: (s: Settings) => void;
	onPlay: () => void;
}) {
	const set = (change: Partial<Settings>) => onChange({ ...value, ...change });
	return (
		<div className="flex w-60 flex-col gap-1 text-sm">
			{(["Filters", "Groups", "Display", "Forces"] as const).map((part) => (
				<details key={part} open={part === "Filters"} className="py-1">
					<summary className="cursor-pointer font-medium">{part}</summary>
					<div className="flex flex-col gap-2 py-2 pl-3 text-xs">
						{SWITCHES[part].map(([key, label]) => (
							<label key={key} className="flex items-center justify-between">
								{label}
								<input
									type="checkbox"
									className="accent-primary"
									checked={value[key]}
									onChange={(e) => set({ [key]: e.target.checked })}
								/>
							</label>
						))}
						{part === "Groups" && <GraphGroups value={value} set={set} />}
						{SLIDERS[part].map(([key, label, min, max, step]) => (
							<label key={key} className="flex flex-col gap-1">
								{label}
								<input
									type="range"
									className="accent-primary"
									{...{ min, max, step }}
									value={value[key]}
									onChange={(e) => set({ [key]: Number(e.target.value) })}
								/>
							</label>
						))}
						{part === "Display" && (
							<Button size="sm" onClick={onPlay}>
								Animate
							</Button>
						)}
					</div>
				</details>
			))}
			<Button size="sm" variant="ghost" onClick={() => onChange(DEFAULTS)}>
				Restore defaults
			</Button>
		</div>
	);
}

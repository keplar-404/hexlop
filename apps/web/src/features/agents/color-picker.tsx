"use client";

import { COLORS } from "@repo/shared/avatar";
import { CheckIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// The avatar's color: preset swatches, or any color from the rainbow one.
export function ColorPicker({
	value,
	onChange,
}: {
	value: string;
	onChange: (color: string) => void;
}) {
	return (
		<fieldset aria-label="Colors" className="flex items-center gap-2">
			{COLORS.map((c) => {
				const on = value === c;
				return (
					<button
						key={c}
						type="button"
						aria-pressed={on}
						aria-label={c}
						onClick={() => onChange(c)}
						className={cn(
							"grid size-6 place-items-center rounded-full shadow-sm ring-offset-2 ring-offset-background transition-transform hover:scale-110",
							on && "ring-2 ring-primary",
						)}
						style={{ background: c }}
					>
						{on && (
							<CheckIcon className="size-3 text-black/70 mix-blend-luminosity" />
						)}
					</button>
				);
			})}
			<label
				className="relative size-6 cursor-pointer overflow-hidden rounded-full bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)] shadow-sm"
				title="Any color"
			>
				<input
					type="color"
					value={value}
					onChange={(e) => onChange(e.target.value)}
					className="absolute inset-0 cursor-pointer opacity-0"
					aria-label="Any color"
				/>
			</label>
		</fieldset>
	);
}

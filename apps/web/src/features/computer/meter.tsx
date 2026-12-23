import type { LucideIcon } from "lucide-react";
import { Dots } from "@/features/credits/dots";

// One big number with its dot track.
export function Meter({
	icon: Icon,
	label,
	value,
	max,
	children,
}: {
	icon: LucideIcon;
	label: string;
	value: number;
	max: number;
	children: React.ReactNode;
}) {
	return (
		<div className="flex flex-col gap-2.5">
			<span className="flex items-center gap-1.5 font-mono text-xs text-muted-foreground uppercase">
				<Icon className="size-3.5" />
				{label}
			</span>
			<span className="text-xl font-semibold tabular-nums">{children}</span>
			<Dots value={value} max={max} count={32} />
		</div>
	);
}

import { cn } from "cn";

const lit = (value: number, max: number, count: number) =>
	max > 0 ? Math.round((Math.min(max, Math.max(0, value)) / max) * count) : 0;

// Dense glowing dot track (the design's main meter): `value` of `max` lit.
export function Dots({
	value,
	max,
	count,
	className,
}: {
	value: number;
	max: number;
	count: number;
	className?: string;
}) {
	const on = lit(value, max, count);
	const row = (
		<div className="flex justify-between gap-px">
			{Array.from({ length: count }, (_, i) => (
				<span
					// biome-ignore lint/suspicious/noArrayIndexKey: fixed dots
					key={i}
					className={cn(
						"aspect-square max-w-1 min-w-0 flex-1 rounded-full",
						i < on
							? "bg-primary shadow-[0_0_3px] shadow-primary"
							: "bg-muted-foreground/25",
					)}
				/>
			))}
		</div>
	);
	// Two identical rows, like the design's double dot track.
	return (
		<div
			role="img"
			aria-label={`${value} of ${max}`}
			className={cn("flex flex-col gap-[3px]", className)}
		>
			{row}
			{row}
		</div>
	);
}

// Segmented pixel blocks (the design's per-kind meter): orange = used earlier this
// period, white = used in the last 24 hours.
export function Blocks({
	value,
	today = 0,
	max,
	count = 24,
	className,
}: {
	value: number;
	today?: number;
	max: number;
	count?: number;
	className?: string;
}) {
	const on = Math.max(value > 0 ? 1 : 0, lit(value, max, count));
	const head = Math.min(
		on,
		Math.max(today > 0 ? 1 : 0, lit(today, max, count)),
	);
	return (
		<div
			role="img"
			aria-label={`${value} of ${max}`}
			className={cn("flex gap-[2px]", className)}
		>
			{Array.from({ length: count }, (_, i) => (
				<span
					// biome-ignore lint/suspicious/noArrayIndexKey: fixed blocks
					key={i}
					className={cn(
						"h-2.5 min-w-0 flex-1 rounded-[1.5px]",
						i < on - head
							? "bg-primary"
							: i < on
								? "bg-foreground/85"
								: "bg-muted-foreground/20",
					)}
				/>
			))}
		</div>
	);
}

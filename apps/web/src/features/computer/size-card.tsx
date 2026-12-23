import { canUse, SIZES, type Size } from "@repo/shared/computer-sizes";
import { PAID, PLANS, type Plan } from "@repo/shared/credits";
import { cn } from "cn";
import { LockIcon } from "lucide-react";

// One size to pick: its power and price, and the plan that unlocks it when it's locked.
export function SizeCard({
	id,
	plan,
	picked,
	note,
	onPick,
}: {
	id: Size;
	plan: Plan;
	picked: boolean;
	note: string | false;
	onPick: () => void;
}) {
	const s = SIZES[id];
	const locked = !canUse(plan, id);
	const unlock = locked && PAID.find((p) => canUse(p, id));
	return (
		<label
			className={cn(
				"relative flex cursor-pointer flex-col gap-0.5 rounded-lg border p-3 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring",
				picked
					? "border-primary bg-primary/5 shadow-[0_0_20px_-8px] shadow-primary"
					: "hover:bg-muted/50",
				locked && "cursor-not-allowed opacity-60",
			)}
		>
			<input
				type="radio"
				name="size"
				className="sr-only"
				checked={picked}
				disabled={locked}
				onChange={onPick}
			/>
			<span className="font-semibold tabular-nums">{s.cpu} CPU</span>
			<span className="text-sm tabular-nums">{s.gb} GB RAM</span>
			<span className="mt-1.5 text-xs text-muted-foreground">
				{s.perMin} credits / min
			</span>
			<span className="flex min-h-4 items-center gap-1 text-xs text-muted-foreground">
				{note ||
					(unlock && (
						<>
							<LockIcon className="size-3" /> {PLANS[unlock].name}
						</>
					))}
			</span>
		</label>
	);
}

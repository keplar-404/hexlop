import { AlarmClockIcon, ZapIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// Scheduled: its run time; event: the app it watches (white tile: dark logos stay visible).
export function RoutineTile({
	r,
}: {
	r: { enabled: boolean; startAt: string; app: string | null };
}) {
	return (
		<span
			className={cn(
				"grid size-9 shrink-0 place-items-center rounded-xl",
				r.startAt
					? "border bg-muted/60 text-primary [&_svg]:size-4"
					: r.app
						? "bg-white p-1.5"
						: "bg-amber-400/15 text-amber-400",
				!r.enabled && "opacity-40",
			)}
		>
			{r.startAt ? (
				<AlarmClockIcon />
			) : r.app ? (
				// biome-ignore lint/performance/noImgElement: tiny remote app logo
				<img
					src={`https://logos.composio.dev/api/${r.app}`}
					alt=""
					className="size-full object-contain"
				/>
			) : (
				<ZapIcon />
			)}
		</span>
	);
}

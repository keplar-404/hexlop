import { cn } from "@/lib/utils";
import type { Node } from "./graph-filter";
import { KINDS } from "./graph-kinds";

// What each color means and how many there are; a click hides or shows that kind.
export function GraphLegend({
	nodes,
	hidden,
	onChange,
}: {
	nodes: Node[];
	hidden: string[];
	onChange: (hidden: string[]) => void;
}) {
	return (
		<div className="flex flex-wrap gap-1.5">
			{Object.entries(KINDS).map(([kind, { color, label }]) => {
				const count = nodes.filter((d) => d.kind === kind).length;
				if (!count) return null;
				const off = hidden.includes(kind);
				return (
					<button
						key={kind}
						type="button"
						aria-pressed={!off}
						onClick={() =>
							onChange(
								off ? hidden.filter((k) => k !== kind) : [...hidden, kind],
							)
						}
						className={cn(
							"flex items-center gap-1.5 rounded-full bg-card/80 px-2.5 py-1 text-xs ring-1 ring-border backdrop-blur transition-colors hover:bg-muted",
							off && "text-muted-foreground line-through opacity-60",
						)}
					>
						<span
							className="size-2 rounded-full"
							style={{ background: color }}
						/>
						{label}
						<span className="text-muted-foreground tabular-nums">{count}</span>
					</button>
				);
			})}
		</div>
	);
}

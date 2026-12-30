import { XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Settings } from "./graph-filter";

const COLORS = ["#7aa2f7", "#9ece6a", "#e0af68", "#bb9af7", "#f7768e"];

const Dot = ({ color }: { color: string }) => (
	<span
		className="size-2.5 shrink-0 rounded-full"
		style={{ background: color }}
	/>
);

// Dots whose name has a word get a color of their own, as in Obsidian.
export function GraphGroups({
	value: { groups },
	set,
}: {
	value: Settings;
	set: (change: Partial<Settings>) => void;
}) {
	const free = COLORS.find((c) => !groups.some((g) => g.color === c));
	return (
		<>
			{groups.map((g) => (
				<div key={g.color} className="flex items-center gap-1.5">
					<Dot color={g.color} />
					<Input
						aria-label="Names with"
						placeholder="Names with…"
						className="h-7 text-xs"
						value={g.text}
						onChange={(e) =>
							set({
								groups: groups.map((x) =>
									x === g ? { ...g, text: e.target.value } : x,
								),
							})
						}
					/>
					<Button
						size="icon-sm"
						variant="ghost"
						aria-label="Remove group"
						onClick={() => set({ groups: groups.filter((x) => x !== g) })}
					>
						<XIcon />
					</Button>
				</div>
			))}
			{free && (
				<Button
					size="sm"
					variant="outline"
					onClick={() =>
						set({ groups: [...groups, { text: "", color: free }] })
					}
				>
					New group
				</Button>
			)}
		</>
	);
}

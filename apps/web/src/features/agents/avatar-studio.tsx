"use client";

// Pick an agent's face. The ref goes into the form as a hidden "avatar" input.
import {
	defaultRef,
	type Material,
	makeRef,
	parseRef,
	SHAPES,
} from "@repo/shared/avatar";
import { useState } from "react";
import { AvatarView } from "@/components/bot-avatar";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useAvatar } from "@/lib/avatar";
import { cn } from "@/lib/utils";
import { ColorPicker } from "./color-picker";
import { center, useShapeWheel } from "./shape-wheel";

const MATERIAL_LABEL: Record<Material, string> = {
	flat: "Flat",
	fluffy: "Fluffy",
	glass: "Glass",
};

export function AvatarStudio({
	seed,
	initial,
	name,
}: {
	seed: string;
	initial?: string | null;
	name: string;
}) {
	const [ref, setRef] = useState(initial ?? defaultRef(seed));
	const look = useAvatar(ref, seed);
	const r = parseRef(ref) ?? parseRef(defaultRef(seed));

	const set = (patch: Partial<NonNullable<typeof r>>) => {
		if (!r) return;
		setRef(makeRef({ ...r, ...patch }));
	};

	const wheel = useShapeWheel((id) => set({ kind: "g", id }));

	return (
		<div className="flex flex-col items-center gap-4">
			<input type="hidden" name="avatar" value={ref} />
			<div className="flex w-full flex-col items-center gap-1 pt-2">
				{look && (
					<AvatarView
						look={look}
						live
						size={112}
						state="idle"
						label={name || "Your agent"}
					/>
				)}
				<p className="max-w-full truncate font-semibold text-base tracking-tight">
					{name || "Your agent"}
				</p>
				<p className="text-muted-foreground text-xs">
					{look?.definition.name ?? ""}
					{r && r.material !== "flat" ? ` · ${MATERIAL_LABEL[r.material]}` : ""}
				</p>
			</div>

			<fieldset
				ref={wheel}
				aria-label="Shapes"
				className="avatar-wheel relative flex w-full min-w-0 snap-x snap-mandatory items-center gap-1 overflow-x-auto px-[calc(50%-1.75rem)] py-2 [scrollbar-width:none]"
			>
				{SHAPES.map((s) => {
					const on = r?.kind === "g" && r.id === s.id;
					return (
						<button
							key={s.id}
							type="button"
							data-shape={s.id}
							aria-pressed={on}
							title={s.name}
							onClick={(e) => {
								set({ kind: "g", id: s.id });
								if (wheel.current)
									center(wheel.current, e.currentTarget, "smooth");
							}}
							className={cn(
								"grid size-14 shrink-0 snap-center place-items-center rounded-full bg-muted/70 transition-[background-color,box-shadow]",
								on && "bg-accent ring-2 ring-primary",
							)}
						>
							<AvatarView
								look={{
									definition: s,
									color: r?.color ?? "#ff7a1a",
									material: "flat",
								}}
								size={32}
							/>
						</button>
					);
				})}
			</fieldset>

			<div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
				<ColorPicker
					value={r?.color ?? "#ff7a1a"}
					onChange={(color) => set({ color })}
				/>
				<ToggleGroup
					variant="outline"
					size="sm"
					aria-label="Finish"
					value={[r?.material ?? "flat"]}
					onValueChange={(v: string[]) =>
						v[0] && set({ material: v[0] as Material })
					}
				>
					{(["flat", "fluffy"] as const).map((m) => (
						<ToggleGroupItem key={m} value={m} className="px-3">
							{MATERIAL_LABEL[m]}
						</ToggleGroupItem>
					))}
				</ToggleGroup>
			</div>
		</div>
	);
}

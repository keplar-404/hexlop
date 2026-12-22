"use client";
import { CompassIcon } from "lucide-react";
import { Glide, glideSurface } from "@/components/ui/glide";
import { Kbd } from "@/components/ui/kbd";
import { RoutineStartCard } from "@/features/routines/routine-note";
import { openPanelTab } from "@/lib/chat-ui";
import { TOOLS } from "./panel-tab";

// The Start tab: one card per tool, with its shortcut.
export function PanelStart() {
	return (
		<div className="m-auto flex w-full max-w-md flex-col items-center gap-3 px-4 py-8">
			<Glide items="[data-glide-item]" className="rounded-xl" />
			<CompassIcon
				className="mb-6 size-12 text-muted-foreground/50"
				aria-hidden
			/>
			{Object.entries(TOOLS).map(([id, { label, hint, Icon, shortcut }]) => (
				<button
					key={id}
					type="button"
					data-glide-item
					onClick={() => openPanelTab(id)}
					className={`flex w-full items-center gap-4 rounded-xl border px-5 py-4 text-left text-card-foreground hover:opacity-100 ${glideSurface}`}
				>
					<span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
						<Icon className="size-4" aria-hidden />
					</span>
					<span className="min-w-0 flex-1">
						<span className="block font-medium">{label}</span>
						<span className="block text-xs text-muted-foreground">{hint}</span>
					</span>
					{shortcut && <Kbd className="font-mono">{shortcut}</Kbd>}
				</button>
			))}
			<RoutineStartCard />
		</div>
	);
}

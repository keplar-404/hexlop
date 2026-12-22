"use client";

import { ClockIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardAction,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { glideSurface } from "@/components/ui/glide";
import { api } from "@/lib/api";
import { openPanelTab } from "@/lib/chat-ui";
import { refreshRoutines } from "./data";
import { useCurrent } from "./routine-current";

// The agent's notes: read only; Reset clears them and the next good run writes new ones.
export function Note({
	id,
	field,
	label,
	text,
	empty,
	hint,
}: {
	id: string;
	field: "steps" | "autoOk";
	label: string;
	text?: string;
	empty: string;
	hint: string;
}) {
	async function reset() {
		const res = await api.api.routines[":id"]
			.$patch({ param: { id }, json: { [field]: "" } })
			.catch(() => undefined);
		if (!res?.ok) return toast.error("Could not reset.");
		toast(`${label} cleared`);
		refreshRoutines(id);
	}
	return (
		<Card size="sm">
			<CardHeader>
				<CardTitle className="text-sm">{label}</CardTitle>
				<CardDescription>{hint}</CardDescription>
				{text && (
					<CardAction>
						<Button type="button" variant="ghost" size="xs" onClick={reset}>
							Reset
						</Button>
					</CardAction>
				)}
			</CardHeader>
			<CardContent>
				<p className="rounded-md border bg-muted/50 px-3 py-2 text-sm whitespace-pre-wrap text-muted-foreground">
					{text || empty}
				</p>
			</CardContent>
		</Card>
	);
}

export function RoutineStartCard() {
	if (!useCurrent()) return null;
	return (
		<button
			type="button"
			data-glide-item
			onClick={() => openPanelTab("routine")}
			className={`flex w-full items-center gap-4 rounded-xl border px-5 py-4 text-left text-card-foreground hover:opacity-100 ${glideSurface}`}
		>
			<span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
				<ClockIcon className="size-4" aria-hidden />
			</span>
			<span className="min-w-0 flex-1">
				<span className="block font-medium">Edit routine</span>
				<span className="block text-xs text-muted-foreground">
					Name, instructions, schedule and saved steps
				</span>
			</span>
		</button>
	);
}

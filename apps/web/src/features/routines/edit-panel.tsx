"use client";

import { ClockIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { create } from "zustand";
import {
	Form,
	FormField,
	type FormValues,
	SubmitButton,
} from "@/components/form";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardAction,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	Field,
	FieldGroup,
	FieldLabel,
	FieldLegend,
	FieldSet,
} from "@/components/ui/field";
import { glideSurface } from "@/components/ui/glide";
import { api } from "@/lib/api";
import { closePanelTab, openPanelTab } from "@/lib/chat-ui";
import { refreshRoutines, useRoutine } from "./data";
import { type Repeat, RepeatPicker, timezone } from "./timing";

// `owner` stops an old run chat's late cleanup closing the new tab.
const useCurrentStore = create<{ id?: string; owner?: object }>(() => ({}));
const useCurrent = () => useCurrentStore((s) => s.id);

// Inside an agent's Routines tab: the edit form shows this routine, in place.
export function editRoutine(id: string) {
	useCurrentStore.setState({ id, owner: {} });
	refreshRoutines(id);
}

export function useEditRoutine(routineId: string, enabled = true) {
	useEffect(() => {
		if (!enabled) return;
		const owner = {};
		useCurrentStore.setState({ id: routineId, owner });
		// A run may have just saved new steps: don't show the cached copy.
		refreshRoutines(routineId);
		openPanelTab("routine");
		return () => {
			if (useCurrentStore.getState().owner !== owner) return;
			useCurrentStore.setState({ id: undefined, owner: undefined });
			closePanelTab("routine");
		};
	}, [routineId, enabled]);
}

// onDone: shown inline under a routine; Cancel and Save close it.
export function RoutineEditPanel({ onDone }: { onDone?: () => void } = {}) {
	const id = useCurrent();
	const r = useRoutine(id).data?.routine;
	if (!id)
		return (
			<p className="p-4 text-sm text-muted-foreground">
				Open a routine run to edit it.
			</p>
		);
	if (!r) return <p className="p-4 text-sm text-muted-foreground">Loading…</p>;
	// key: a new routine starts a fresh form, not on every refresh.
	return <EditForm key={r.id} r={r} onDone={onDone} />;
}

type Routine = NonNullable<ReturnType<typeof useRoutine>["data"]>["routine"];

function EditForm({ r, onDone }: { r: Routine; onDone?: () => void }) {
	const [repeat, setRepeat] = useState(r.repeat as Repeat);

	async function save(v: FormValues) {
		const res = await api.api.routines[":id"]
			.$patch({
				param: { id: r.id },
				json: {
					name: v.name,
					instructions: v.instructions,
					// An event routine (trigger module) has no clock.
					...(r.startAt && { startAt: v.startAt, repeat }),
					timezone: timezone(),
				},
			})
			.catch(() => undefined);
		if (!res?.ok) {
			toast.error("Could not save the routine.");
			return false;
		}
		toast.success("Routine saved");
		refreshRoutines(r.id);
		onDone?.();
	}

	return (
		<Form
			action={save}
			defaults={{
				name: r.name,
				instructions: r.instructions,
				startAt: r.startAt,
			}}
			keep
			className="flex w-full min-w-0 flex-col gap-4 p-4"
		>
			<FieldGroup>
				<FormField name="name" label="Name" required maxLength={60} />
				<FormField
					name="instructions"
					label="Instructions"
					required
					rows={4}
					maxLength={4000}
				/>
				{r.startAt && (
					<>
						<FormField
							name="startAt"
							label="First run"
							type="datetime-local"
							required
						/>
						<Field>
							<FieldLabel>Repeat</FieldLabel>
							<RepeatPicker value={repeat} onChange={setRepeat} />
						</Field>
					</>
				)}
			</FieldGroup>
			<FieldSet>
				<FieldLegend
					variant="label"
					className="font-mono text-[11px] text-muted-foreground uppercase"
				>
					Learned by the agent
				</FieldLegend>
				<Note
					id={r.id}
					label="Steps that worked"
					field="steps"
					text={r.steps}
					empty="The assistant saves these after a run succeeds."
					hint="Written by the assistant. Given to every new run."
				/>
				<Note
					id={r.id}
					label="No approval needed for"
					field="autoOk"
					text={r.autoOk}
					empty="The assistant lists these after a run succeeds."
					hint="Written by the assistant. Sending, posting, merging and deleting always ask you."
				/>
			</FieldSet>
			<div className="sticky bottom-0 -mx-4 flex justify-end gap-2 border-t bg-sidebar px-4 py-3">
				{onDone && (
					<Button type="button" variant="outline" onClick={onDone}>
						Cancel
					</Button>
				)}
				<SubmitButton>Save</SubmitButton>
			</div>
		</Form>
	);
}

// The agent's notes: read only; Reset clears them and the next good run writes new ones.
function Note({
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

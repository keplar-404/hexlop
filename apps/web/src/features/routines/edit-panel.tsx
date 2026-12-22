"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
	Form,
	FormField,
	type FormValues,
	SubmitButton,
} from "@/components/form";
import { Button } from "@/components/ui/button";
import {
	Field,
	FieldGroup,
	FieldLabel,
	FieldLegend,
	FieldSet,
} from "@/components/ui/field";
import { api } from "@/lib/api";
import { refreshRoutines, useRoutine } from "./data";
import { useCurrent } from "./routine-current";
import { Note } from "./routine-note";
import { type Repeat, RepeatPicker, timezone } from "./timing";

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

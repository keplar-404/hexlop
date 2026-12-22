"use client";

import { useRoutine } from "./data";
import { EditForm } from "./edit-form";
import { useCurrent } from "./routine-current";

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

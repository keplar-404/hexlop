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
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import { api, errorOf } from "@/lib/api";
import { refreshRoutines } from "./data";
import { EventFields, eventConfig } from "./event-fields"; // trigger module
import { TimeFields } from "./time-fields";
import { timezone, timingOf } from "./timing";
import { type When, WhenChip } from "./when-chip";

const tomorrowNine = () => {
	const d = new Date(Date.now() + 86_400_000);
	const p = (n: number) => String(n).padStart(2, "0");
	return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T09:00`;
};

export function CreateRoutineDialog({
	open,
	onOpenChange,
	agentId,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	// The agent it belongs to: its runs act as it and show in its chat.
	agentId: string;
}) {
	const [when, setWhen] = useState<When>("daily");
	const chip = <WhenChip value={when} onChange={setWhen} events />;

	async function create(v: FormValues) {
		const base = {
			name: v.name,
			instructions: v.instructions,
			timezone: timezone(),
			agentId,
		};
		if (when === "event" && !v.slug) {
			toast.error("Pick an app and an event.");
			return false;
		}
		const res = await (when === "event" // trigger module
			? api.api["routine-triggers"].$post({
					json: { ...base, slug: v.slug, config: eventConfig(v) },
				})
			: api.api.routines.$post({
					json: { ...base, ...timingOf(v), repeat: when },
				})
		).catch(() => undefined);
		if (!res?.ok) {
			toast.error(await errorOf(res, "Could not create the routine."));
			return false;
		}
		refreshRoutines();
		onOpenChange(false);
		toast.success("Routine created");
	}

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[90vh] gap-0 overflow-hidden p-0 sm:max-w-lg">
				<Form action={create} className="flex max-h-[90vh] min-h-0 flex-col">
					<DialogHeader className="border-b p-6 pb-4">
						<DialogTitle>New routine</DialogTitle>
						<DialogDescription>
							{when === "event"
								? "This agent runs it on its own when the app event happens."
								: "This agent runs it on its own, at the time you pick."}{" "}
							Each run's result shows in this chat.
						</DialogDescription>
					</DialogHeader>
					<FieldGroup className="min-h-0 overflow-y-auto p-6 *:shrink-0">
						<FormField
							name="name"
							label="Name"
							required
							maxLength={60}
							placeholder="Morning brief"
						/>
						<FormField
							name="instructions"
							label="Instructions"
							required
							rows={4}
							maxLength={4000}
							placeholder="Read my unread email and today's calendar, and send me a short brief on Slack."
						/>
						{/* trigger module */}
						{when === "event" ? (
							<EventFields when={chip} />
						) : (
							<TimeFields when={chip} repeat={when} startAt={tomorrowNine()} />
						)}
					</FieldGroup>
					<DialogFooter className="border-t p-4">
						<Button
							type="button"
							variant="outline"
							onClick={() => onOpenChange(false)}
						>
							Cancel
						</Button>
						<SubmitButton busy="Creating…">Create</SubmitButton>
					</DialogFooter>
				</Form>
			</DialogContent>
		</Dialog>
	);
}
